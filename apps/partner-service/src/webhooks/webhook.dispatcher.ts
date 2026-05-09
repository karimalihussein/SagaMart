import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import * as crypto from 'crypto';
import { PartnerService, Webhook } from '../partners/partner.service';

/**
 * Webhook delivery is the canonical "retries + DLQ" use case.
 *
 *   1. Sign with HMAC(secret, body) — partner verifies authenticity.
 *   2. POST with timeout (~3s).
 *   3. On 2xx: done.
 *   4. On 5xx / timeout: retry with exponential backoff (queue redelivery).
 *   5. After N attempts: park message on DLQ for manual triage.
 *
 * The retry loop is implemented at the RabbitMQ level (TTL + dead-letter
 * exchange) — see docs/EVENTS.md for the topology. Doing it in-process is
 * fragile: a pod restart loses retries.
 */
@Injectable()
export class WebhookDispatcher {
  private readonly log = new Logger(WebhookDispatcher.name);
  constructor(private readonly partners: PartnerService) {}

  async dispatch(eventType: string, payload: unknown): Promise<void> {
    const targets = this.partners.webhooksForEvent(eventType);
    await Promise.all(targets.map(w => this.send(w, eventType, payload)));
  }

  private async send(w: Webhook, eventType: string, payload: unknown): Promise<void> {
    const body = JSON.stringify({ eventType, payload, deliveredAt: new Date().toISOString() });
    const sig = crypto.createHmac('sha256', w.secret).update(body).digest('hex');
    try {
      await axios.post(w.url, body, {
        headers: {
          'content-type': 'application/json',
          'x-sagamart-event': eventType,
          'x-sagamart-signature': `sha256=${sig}`,
        },
        timeout: 3000,
      });
    } catch (err: any) {
      this.log.warn(`webhook ${w.id} failed: ${err.message} — will retry via DLX`);
      throw err;       // let the consumer's nack trigger redelivery
    }
  }
}
