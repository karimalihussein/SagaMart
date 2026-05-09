import { Injectable } from '@nestjs/common';
import { v4 as uuid } from 'uuid';
import * as crypto from 'crypto';

export interface BusinessPartner { id: string; name: string; retailerIds: string[]; }
export interface ApiKey { id: string; partnerId: string; keyHash: string; rateLimit: number; }
export interface Webhook { id: string; partnerId: string; url: string; eventTypes: string[]; secret: string; }

@Injectable()
export class PartnerService {
  private partners = new Map<string, BusinessPartner>();
  private apiKeys = new Map<string, ApiKey>();
  private webhooks: Webhook[] = [];

  create(name: string): BusinessPartner {
    const p = { id: uuid(), name, retailerIds: [] };
    this.partners.set(p.id, p);
    return p;
  }

  /** Bootstrap helper — deterministic id shared with retailer/catalog seeds (no RNG drift). */
  ensure(id: string, name: string): BusinessPartner {
    const prev = this.partners.get(id);
    if (prev) return prev;
    const p: BusinessPartner = { id, name, retailerIds: [] };
    this.partners.set(id, p);
    return p;
  }
  get(id: string) { return this.partners.get(id) ?? null; }

  /**
   * IssueApiKey returns the RAW key ONCE; we store only its sha256. This is
   * the standard "secret on first use" pattern — if the partner loses it
   * they rotate, they don't recover.
   */
  issueApiKey(partnerId: string, rateLimit: number) {
    const raw = uuid().replace(/-/g, '');
    const hash = crypto.createHash('sha256').update(raw).digest('hex');
    const key: ApiKey = { id: uuid(), partnerId, keyHash: hash, rateLimit };
    this.apiKeys.set(key.id, key);
    return { ...key, raw };
  }

  registerWebhook(partnerId: string, url: string, eventTypes: string[]): Webhook {
    const w: Webhook = {
      id: uuid(), partnerId, url, eventTypes,
      secret: crypto.randomBytes(32).toString('hex'),
    };
    this.webhooks.push(w);
    return w;
  }

  webhooksForEvent(eventType: string): Webhook[] {
    return this.webhooks.filter(w => w.eventTypes.includes(eventType));
  }
}
