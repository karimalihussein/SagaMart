import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import * as amqp from 'amqplib';
import {
  EVENT_PUBLISHER_PORT,
  EventPublisherPort,
} from '../../application/ports/event-publisher.port';
import { getTrace, rabbitObservePayload } from '@sagamart/observability';

const EXCHANGE = 'sagamart.events';

@Injectable()
export class RabbitMqEventPublisher implements EventPublisherPort, OnModuleInit, OnModuleDestroy {
  private conn!: Awaited<ReturnType<typeof amqp.connect>>;
  private ch!: amqp.Channel;

  constructor(@InjectPinoLogger(RabbitMqEventPublisher.name) private readonly log: PinoLogger) {}

  async onModuleInit() {
    const url = process.env.RABBIT_URL ?? 'amqp://localhost:5672';
    this.conn = await amqp.connect(url);
    this.ch = await this.conn.createChannel();
    await this.ch.assertExchange(EXCHANGE, 'topic', { durable: true });
    this.log.info({ event: 'rabbit.exchange.ready', metadata: { exchange: EXCHANGE } }, 'rabbit.publisher.ready');
  }

  async onModuleDestroy() {
    await this.ch?.close?.().catch(() => undefined);
    await this.conn?.close?.().catch(() => undefined);
  }

  async publish(routingKey: string, payload: unknown, headers?: Record<string, string>): Promise<void> {
    const t = getTrace();
    const hdr: Record<string, string> = { ...(headers ?? {}) };
    if (t.correlationId && !hdr['x-correlation-id']) hdr['x-correlation-id'] = t.correlationId;
    if (t.requestId && !hdr['x-request-id']) hdr['x-request-id'] = t.requestId;
    if (t.sagaId && !hdr['x-saga-id']) hdr['x-saga-id'] = t.sagaId;

    this.log.info(
      {
        ...rabbitObservePayload({
          kind: 'rabbit.publish',
          routingKey,
          exchange: EXCHANGE,
          correlationId: t.correlationId,
          messageSize: Buffer.byteLength(JSON.stringify(payload ?? {})),
        }),
        event: 'rabbit.publish',
        metadata: {
          payloadType: typeof payload,
        },
      },
      `published ${routingKey}`,
    );

    await this.ch.publish(EXCHANGE, routingKey, Buffer.from(JSON.stringify(payload ?? {})), {
      persistent: true,
      contentType: 'application/json',
      headers: hdr as Record<string, unknown>,
    });
  }
}
