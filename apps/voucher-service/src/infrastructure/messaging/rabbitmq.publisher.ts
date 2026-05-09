import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import * as amqp from 'amqplib';
import {
  EVENT_PUBLISHER_PORT,
  EventPublisherPort,
} from '../../application/ports/event-publisher.port';

const EXCHANGE = 'sagamart.events';

@Injectable()
export class RabbitMqEventPublisher implements EventPublisherPort, OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(RabbitMqEventPublisher.name);
  private conn!: Awaited<ReturnType<typeof amqp.connect>>;
  private ch!: amqp.Channel;

  async onModuleInit() {
    const url = process.env.RABBIT_URL ?? 'amqp://localhost:5672';
    this.conn = await amqp.connect(url);
    this.ch = await this.conn.createChannel();
    await this.ch.assertExchange(EXCHANGE, 'topic', { durable: true });
    this.log.log(`voucher publisher → ${EXCHANGE}`);
  }

  async onModuleDestroy() {
    await this.ch?.close?.().catch(() => undefined);
    await this.conn?.close?.().catch(() => undefined);
  }

  async publish(routingKey: string, payload: unknown, headers?: Record<string, string>): Promise<void> {
    await this.ch.publish(EXCHANGE, routingKey, Buffer.from(JSON.stringify(payload ?? {})), {
      persistent: true,
      contentType: 'application/json',
      headers: headers as Record<string, unknown>,
    });
  }
}
