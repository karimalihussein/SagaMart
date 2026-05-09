import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { DataSource } from 'typeorm';
import { OutboxOrmEntity } from '../../persistence/entities/outbox.orm-entity';
import { EVENT_PUBLISHER_PORT, EventPublisherPort } from '../../../application/ports/event-publisher.port';

/**
 * Polls the transactional outbox and publishes to RabbitMQ — never publish in the same thread as DB commit without outbox.
 */
@Injectable()
export class OutboxRelayService implements OnModuleInit {
  private timer?: NodeJS.Timeout;

  constructor(
    @InjectDataSource()
    private readonly ds: DataSource,
    @Inject(EVENT_PUBLISHER_PORT)
    private readonly publisher: EventPublisherPort,
    @InjectPinoLogger(OutboxRelayService.name) private readonly log: PinoLogger,
  ) {}

  onModuleInit() {
    // Allow RabbitMqEventPublisher to finish assertExchange before first poll (same-phase OnModuleInit order).
    setTimeout(() => {
      this.timer = setInterval(
        () =>
          this.flush().catch((err: unknown) =>
            this.log.error(
              { event: 'outbox.flush.error', err },
              err instanceof Error ? err.message : String(err),
            ),
          ),
        750,
      );
    }, 250);
  }

  async flush() {
    const repo = this.ds.getRepository(OutboxOrmEntity);
    const pending = await repo.find({
      where: { processed: false },
      order: { occurredAt: 'ASC' },
      take: 200,
    });
    for (const row of pending) {
      const hdr: Record<string, string> = {};
      if (row.correlationId) hdr['x-correlation-id'] = row.correlationId;
      const payload = row.payload as Record<string, unknown> | null | undefined;
      const sagaId = payload && typeof payload === 'object' ? (payload as any).sagaId : undefined;
      if (sagaId) hdr['x-saga-id'] = String(sagaId);

      this.log.info(
        {
          event: 'outbox.flush',
          metadata: { outboxType: row.type, outboxId: row.id, routingKey: row.type },
        },
        `outbox publish ${row.type}`,
      );

      await this.publisher.publish(row.type, row.payload, Object.keys(hdr).length ? hdr : undefined);
      row.processed = true;
      row.processedAt = new Date();
      await repo.save(row);
    }
  }
}
