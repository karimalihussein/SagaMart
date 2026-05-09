import { OfferAggregate } from './entities/offer.aggregate';

/**
 * Outbound port — implemented by infrastructure/persistence/repositories.
 * Domain depends on this interface, not on Postgres or TypeORM.
 *
 * Why a symbol? NestJS DI needs a token. Domain doesn't import from Nest,
 * so the symbol is plain TS — Nest binds it in app.module.ts.
 */
export const OFFER_REPOSITORY = Symbol('OFFER_REPOSITORY');

export interface OfferRepository {
  /** Atomic save: aggregate state + outbox events in ONE transaction. */
  save(offer: OfferAggregate, outboxEvents: OutboxEnvelope[]): Promise<void>;
  /** Append integration rows only (used for saga failure signals without touching aggregate snapshots). */
  appendOutbox(outboxEvents: OutboxEnvelope[]): Promise<void>;
  findById(id: string): Promise<OfferAggregate | null>;
  list(filter: { retailerId?: string }, page: number, size: number): Promise<{ items: OfferAggregate[]; total: number }>;
}

export interface OutboxEnvelope {
  id: string;                  // uuid
  type: string;                // routing key, e.g. "offer.redeemed"
  payload: unknown;
  occurredAt: Date;
  correlationId?: string;
}
