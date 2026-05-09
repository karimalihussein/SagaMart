import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import * as amqp from 'amqplib';

/** Fire-and-forget topic publisher — retailers emit integration facts without owning an outbox (demo tradeoff documented in Bootstrap). */
@Injectable()
export class RetailEventPublisher implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(RetailEventPublisher.name);
  private conn?: Awaited<ReturnType<typeof amqp.connect>>;
  private ch?: amqp.Channel;

  async onModuleInit() {
    const url = process.env.RABBIT_URL ?? 'amqp://localhost:5672';
    this.conn = await amqp.connect(url);
    this.ch = await this.conn.createChannel();
    await this.ch.assertExchange('sagamart.events', 'topic', { durable: true });
    this.log.log('publisher ready');
  }

  async onModuleDestroy() {
    await this.ch?.close().catch(() => undefined);
    await this.conn?.close().catch(() => undefined);
  }

  async emit(routingKey: string, payload: Record<string, unknown>) {
    if (!this.ch) return;
    await this.ch.publish(
      'sagamart.events',
      routingKey,
      Buffer.from(JSON.stringify(payload)),
      { persistent: true, contentType: 'application/json' },
    );
  }
}
