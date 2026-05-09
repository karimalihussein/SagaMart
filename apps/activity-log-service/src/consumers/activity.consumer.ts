import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as amqp from 'amqplib';
import { LogRepository } from '../logs/log.repository';

/**
 * Catch-all consumer. Binds with `#` so it receives every event published on
 * the `sagamart.events` exchange. Each event becomes one immutable row.
 *
 * Why not call this synchronously from each service? Because:
 *   - It would couple every service to activity-log's availability.
 *   - It would slow down every write path by an extra network call.
 *   - Audit logs being a few seconds behind is fine — they are read-mostly.
 */
@Injectable()
export class ActivityConsumer implements OnModuleInit {
  private readonly log = new Logger(ActivityConsumer.name);
  constructor(private readonly repo: LogRepository) {}

  async onModuleInit() {
    const url = process.env.RABBIT_URL ?? 'amqp://localhost:5672';
    const conn = await amqp.connect(url);
    const ch = await conn.createChannel();
    await ch.assertExchange('sagamart.events', 'topic', { durable: true });
    await ch.assertQueue('activity-log.firehose', { durable: true });
    await ch.bindQueue('activity-log.firehose', 'sagamart.events', '#');

    await ch.consume('activity-log.firehose', async (msg: amqp.ConsumeMessage | null) => {
      if (!msg) return;
      try {
        const eventType = msg.fields.routingKey;
        const payload: any = JSON.parse(msg.content.toString());
        const correlationId =
          (msg.properties.headers?.['x-correlation-id'] as string | undefined) ??
          payload?.correlationId;

        const actorId = payload?.actorId ?? payload?.userId ?? payload?.clientId ?? undefined;

        const [subjectType] = eventType.split('.');
        const subjectId =
          payload?.offerId ?? payload?.voucherId ?? payload?.retailerId ?? payload?.id ?? 'unknown';

        await this.repo.append({
          eventType,
          subjectType,
          subjectId,
          correlationId,
          actorId,
          actorRole: payload?.actorRole,
          payload,
        });
        ch.ack(msg);
      } catch (err: any) {
        this.log.error(`activity append failed: ${err.message}`);
        ch.nack(msg, false, false);
      }
    });

    this.log.log('activity-log firehose listening');
  }
}
