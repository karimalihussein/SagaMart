/**
 * CQRS command: transactional offer creation (+ search projection hints emitted via outbox).
 *
 * WHY `searchHints` here? Search lives in another bounded context/service. We still want a rich ES
 * document at `offer.created` time without coupling offer-command handlers to Elasticsearch or
 * invoking retailer RPCs synchronously — controlled denormalisation at write time keeps the projector dumb.
 *
 * Patterns: CQRS, eventual consistency hints, deterministic seeding (`offerId`, `explicitCodes`).
 */
export class CreateOfferCommand {
  constructor(
    public readonly retailerId: string,
    public readonly title: string,
    public readonly description: string,
    public readonly priceMinor: bigint,
    public readonly discountMinor: bigint,
    public readonly currency: string,
    public readonly totalCodes: number,
    public readonly expiresAtUnix: number,
    public readonly offerId?: string,
    /** Must match totalCodes length when supplied; used by seeds/integration tests. */
    public readonly explicitCodes?: string[],
    public readonly correlationId?: string,
    public readonly searchHints?: { retailerName: string; categoryNames: string[]; tagNames: string[] },
  ) {}
}
