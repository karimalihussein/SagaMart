import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import * as amqp from 'amqplib';

import {
  rabbitObservePayload,
  runWithTraceAsync,
  mergeTrace,
} from '@sagamart/observability';
import { ElasticIndexer } from '../indexers/elastic.indexer';

function amqpHeader(h: unknown): string | null {
  if (h == null) return null;
  if (typeof h === 'string') return h;
  // amqplib may surface headers as buffers
  if (Buffer.isBuffer(h)) return h.toString('utf8');
  if (typeof (h as any).toString === 'function') return String(h);
  return null;
}

/**
 * search-service is purely event-driven — it never exposes a write API.
 *
 * Choreography projector: observes topic events and pushes read models into Elasticsearch.
 */
@Injectable()
export class EventConsumer implements OnModuleInit {
  constructor(
    private readonly indexer: ElasticIndexer,
    @InjectPinoLogger(EventConsumer.name) private readonly log: PinoLogger,
  ) {}

  async onModuleInit() {
    const url = process.env.RABBIT_URL ?? 'amqp://localhost:5672';
    const conn = await amqp.connect(url);
    const ch = await conn.createChannel();
    await ch.assertExchange('sagamart.events', 'topic', { durable: true });
    await ch.assertQueue('search.offers.projector', { durable: true });
    for (const rk of [
      'offer.created',
      'offer.updated',
      'offer.redeemed',
      'offer.expired',
      'offer.codes.uploaded',
      'offer.redemption.failed',
      'retailer.updated',
    ]) {
      await ch.bindQueue('search.offers.projector', 'sagamart.events', rk);
    }

    await ch.consume('search.offers.projector', async (msg: amqp.ConsumeMessage | null) => {
      if (!msg) return;
      const rk = msg.fields.routingKey ?? 'unknown';

      await runWithTraceAsync(
        {
          correlationId: amqpHeader((msg.properties.headers as Record<string, unknown> | undefined)?.['x-correlation-id']),
          requestId: amqpHeader((msg.properties.headers as Record<string, unknown> | undefined)?.['x-request-id']),
          sagaId: amqpHeader((msg.properties.headers as Record<string, unknown> | undefined)?.['x-saga-id']),
          rabbitRoutingKey: rk,
          grpcMethod: null,
          event: `search.projector.consume.${rk}`,
        },
        async () => {
          const receive = rabbitObservePayload({
            kind: 'rabbit.consume',
            routingKey: rk,
            queue: 'search.offers.projector',
            correlationId: amqpHeader(
              (msg.properties.headers as Record<string, unknown> | undefined)?.['x-correlation-id'],
            ),
            messageSize: msg.content.length,
            redelivered: msg.fields.redelivered === true,
          });
          mergeTrace({
            rabbitRoutingKey: rk,
          });
          this.log.info(
            {
              ...receive,
              metadata: { queue: 'search.offers.projector' },
            },
            receive.message,
          );

          try {
            const payload = JSON.parse(msg.content.toString());

            switch (rk) {
              case 'offer.created':
              case 'offer.updated':
              case 'offer.codes.uploaded':
                await this.indexer.indexOffer(payload);
                break;
              case 'offer.redeemed':
                await this.indexer.indexOffer(payload);
                break;
              case 'offer.expired':
                await this.indexer.deleteOffer(payload.offerId);
                break;
              case 'offer.redemption.failed':
                mergeTrace({
                  entityType: 'offer',
                  entityId: typeof payload.offerId === 'string' ? payload.offerId : null,
                  metadata: { payloadKeys: typeof payload === 'object' ? Object.keys(payload ?? {}) : [] },
                });
                this.log.warn(
                  { event: 'search.project.redemption_failed.observe', sagaId: payload.sagaId ?? null },
                  'offer.redemption.failed observed',
                );
                break;
              case 'retailer.updated':
                this.log.info({ event: 'search.project.retailer_updated' }, `retailer ${payload.id}`);
                break;
            }

            ch.ack(msg);
            const ackLine = rabbitObservePayload({
              kind: 'rabbit.ack',
              routingKey: rk,
              queue: 'search.offers.projector',
            });
            this.log.info({ ...ackLine }, ackLine.message);
          } catch (err: unknown) {
            mergeTrace({
              metadata: {
                rabbitError:
                  err instanceof Error ? err.message : typeof err === 'string' ? err : JSON.stringify(err),
              },
            });
            const nackLine = rabbitObservePayload({
              kind: 'rabbit.nack',
              routingKey: rk,
              queue: 'search.offers.projector',
              error: err instanceof Error ? err.message : String(err),
            });
            this.log.error({ ...nackLine, err }, nackLine.message);
            ch.nack(msg, false, false);
          }
        },
      );
    });

    this.log.info({ event: 'rabbit.consumer.ready', metadata: { queue: 'search.offers.projector' } }, 'search.projector');
  }
}
