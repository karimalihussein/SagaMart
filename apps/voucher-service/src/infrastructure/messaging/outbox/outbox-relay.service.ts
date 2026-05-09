import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { OutboxOrmEntity } from '../../persistence/entities/outbox.orm-entity';
import { EVENT_PUBLISHER_PORT, EventPublisherPort } from '../../../application/ports/event-publisher.port';

@Injectable()
export class OutboxRelayService implements OnModuleInit {
  private readonly log = new Logger(OutboxRelayService.name);
  private timer?: ReturnType<typeof setInterval>;

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    @Inject(EVENT_PUBLISHER_PORT) private readonly publisher: EventPublisherPort,
  ) {}

  onModuleInit() {
    setTimeout(() => {
      this.timer = setInterval(() => this.flush().catch(e => this.log.error(String(e))), 750);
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
      const headers = row.correlationId ? { 'x-correlation-id': row.correlationId } : undefined;
      await this.publisher.publish(row.type, row.payload, headers);
      row.processed = true;
      row.processedAt = new Date();
      await repo.save(row);
    }
  }
}
