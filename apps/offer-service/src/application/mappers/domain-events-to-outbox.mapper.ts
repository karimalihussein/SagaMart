import { v4 as uuid } from 'uuid';
import {
  DomainEvent,
  OfferArchived,
  OfferCodeReleased,
  OfferCodeReserved,
  OfferCodesUploaded,
  OfferCreated,
  OfferDepleted,
  OfferExpired,
  OfferRedeemed,
  OfferUpdated,
} from '../../domain/offer/events/offer.events';
import { OfferAggregate } from '../../domain/offer/entities/offer.aggregate';
import { OutboxEnvelope } from '../../domain/offer/offer.repository';
import { offerToSearchDocument } from './offer-search-document.mapper';

export type DomainOutboxContext = {
  /** JWT subject propagated from the gateway — enriches `offer.redeemed` payloads for auditors. */
  actorUserId?: string;
  /**
   * Search-service is eventual + denormalised; emitting retailer/category/tag chips on creation
   * avoids a brittle cross-service read during the CQRS command path while still keeping offer-service authoritative for offers only.
   */
  offerCreatedSearchHints?: {
    retailerName: string;
    categoryNames: string[];
    tagNames: string[];
  };
};

/** Maps aggregate domain events to integration outbox envelopes (routing key = domain event `type`). */
export function domainEventsToOutbox(
  events: DomainEvent[],
  offer: OfferAggregate,
  correlationId?: string,
  ctx?: DomainOutboxContext,
): OutboxEnvelope[] {
  return events.map(e => envelopeForEvent(e, offer, correlationId, ctx));
}

function envelopeForEvent(
  e: DomainEvent,
  offer: OfferAggregate,
  correlationId?: string,
  ctx?: DomainOutboxContext,
): OutboxEnvelope {
  return {
    id: uuid(),
    type: e.type,
    occurredAt: e.occurredAt,
    correlationId,
    payload: buildPayload(e, offer, ctx),
  };
}

function buildPayload(e: DomainEvent, offer: OfferAggregate, ctx?: DomainOutboxContext): Record<string, unknown> {
  if (e instanceof OfferCreated) {
    const base = offerToSearchDocument(offer) as Record<string, unknown>;
    if (ctx?.offerCreatedSearchHints) {
      base.retailerName = ctx.offerCreatedSearchHints.retailerName;
      base.categoryNames = ctx.offerCreatedSearchHints.categoryNames;
      base.tagNames = ctx.offerCreatedSearchHints.tagNames;
    }
    return {
      ...base,
      entityId: e.offerId,
      event: e.type,
      offerId: e.offerId,
      totalCodes: e.totalCodes,
    };
  }
  if (e instanceof OfferUpdated || e instanceof OfferCodesUploaded || e instanceof OfferCodeReserved ||
      e instanceof OfferCodeReleased || e instanceof OfferDepleted) {
    return {
      ...(offerToSearchDocument(offer) as Record<string, unknown>),
      offerId: offer.id,
      entityId: offer.id,
      event: e.type,
    };
  }
  if (e instanceof OfferRedeemed) {
    return {
      ...(offerToSearchDocument(offer) as Record<string, unknown>),
      offerId: e.offerId,
      code: e.code,
      clientId: e.clientId,
      entityId: e.offerId,
      event: e.type,
      userId: ctx?.actorUserId,
    };
  }
  if (e instanceof OfferArchived) {
    return {
      entityId: e.offerId,
      event: e.type,
      offerId: e.offerId,
      reason: e.reason,
      ...offerToSearchDocument(offer),
    };
  }
  if (e instanceof OfferExpired) {
    return { offerId: e.offerId, id: e.offerId };
  }
  return { offerId: offer.id };
}
