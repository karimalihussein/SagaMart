/**
 * Domain events. Past tense. Immutable. Carry only what consumers need.
 *
 * These are INTERNAL events — emitted by the aggregate, consumed by the
 * application layer to drive integration events through the outbox.
 * Never publish a domain event directly to RabbitMQ — go through the outbox.
 */

export abstract class DomainEvent {
  public readonly occurredAt = new Date();
  abstract readonly type: string;
}

export class OfferCreated extends DomainEvent {
  readonly type = 'offer.created';
  constructor(
    public readonly offerId: string,
    public readonly retailerId: string,
    public readonly title: string,
    public readonly totalCodes: number,
    public readonly expiresAt: Date,
  ) { super(); }
}

export class OfferUpdated extends DomainEvent {
  readonly type = 'offer.updated';
  constructor(public readonly offerId: string, public readonly changes: Record<string, unknown>) { super(); }
}

export class OfferArchived extends DomainEvent {
  readonly type = 'offer.archived';
  constructor(public readonly offerId: string, public readonly reason: string) { super(); }
}

export class OfferExpired extends DomainEvent {
  readonly type = 'offer.expired';
  constructor(public readonly offerId: string) { super(); }
}

export class OfferDepleted extends DomainEvent {
  readonly type = 'offer.depleted';
  constructor(public readonly offerId: string) { super(); }
}

export class OfferCodesUploaded extends DomainEvent {
  readonly type = 'offer.codes.uploaded';
  constructor(public readonly offerId: string, public readonly count: number) { super(); }
}

export class OfferCodeReserved extends DomainEvent {
  readonly type = 'offer.code.reserved';
  constructor(public readonly offerId: string, public readonly code: string, public readonly sagaId: string) { super(); }
}

export class OfferCodeReleased extends DomainEvent {
  readonly type = 'offer.code.released';
  constructor(public readonly offerId: string, public readonly code: string, public readonly sagaId: string) { super(); }
}

export class OfferRedeemed extends DomainEvent {
  readonly type = 'offer.redeemed';
  constructor(public readonly offerId: string, public readonly code: string, public readonly clientId: string) { super(); }
}
