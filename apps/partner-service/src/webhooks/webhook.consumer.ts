import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as amqp from 'amqplib';
import { WebhookDispatcher } from './webhook.dispatcher';

/**
 * RabbitMQ topology for webhook delivery:
 *
 *   exchange: sagamart.events (topic, durable)
 *     ├── queue: partner.webhook.deliver
 *     │     bindings: offer.redeemed, voucher.redeemed, retailer.created, ...
 *     │     args: x-dead-letter-exchange = sagamart.events.dlx
 *     └── exchange: sagamart.events.dlx (fanout)
 *           └── queue: partner.webhook.dlq      (manual triage)
 *
 * On nack-without-requeue (or message TTL expiry), the message goes to the
 * DLX, then onto the DLQ for inspection. This is the simplest correct way
 * to do retries + dead-lettering with RabbitMQ.
 */
@Injectable()
export class WebhookConsumer implements OnModuleInit {
  private readonly log = new Logger(WebhookConsumer.name);
  constructor(private readonly dispatcher: WebhookDispatcher) {}

  async onModuleInit() {
    const url = process.env.RABBIT_URL ?? 'amqp://localhost:5672';
    const conn = await amqp.connect(url);
    const ch = await conn.createChannel();

    await ch.assertExchange('sagamart.events', 'topic', { durable: true });
    await ch.assertExchange('sagamart.events.dlx', 'fanout', { durable: true });
    await ch.assertQueue('partner.webhook.dlq', { durable: true });
    await ch.bindQueue('partner.webhook.dlq', 'sagamart.events.dlx', '');

    await ch.assertQueue('partner.webhook.deliver', {
      durable: true,
      arguments: {
        'x-dead-letter-exchange': 'sagamart.events.dlx',
        'x-message-ttl': 60_000,
      },
    });
    for (const rk of ['offer.redeemed', 'voucher.redeemed', 'retailer.created', 'offer.created', 'offer.redemption.failed']) {
      await ch.bindQueue('partner.webhook.deliver', 'sagamart.events', rk);
    }

    await ch.consume('partner.webhook.deliver', async (msg: amqp.ConsumeMessage | null) => {
      if (!msg) return;
      try {
        const eventType = msg.fields.routingKey;
        const payload = JSON.parse(msg.content.toString());
        await this.dispatcher.dispatch(eventType, payload);
        ch.ack(msg);
      } catch (err: any) {
        this.log.warn(`consume failed: ${err.message}`);
        // requeue=false ⇒ goes to DLX after TTL or immediately
        ch.nack(msg, false, false);
      }
    });
  }
}
