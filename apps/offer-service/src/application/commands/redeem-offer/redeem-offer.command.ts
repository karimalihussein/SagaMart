/** Saga entry-point: validates + reserves codes + persists client ledger side-effects out-of-band. */
export class RedeemOfferCommand {
  constructor(
    public readonly offerId: string,
    public readonly clientId: string,
    public readonly idempotencyKey: string,
    public readonly correlationId: string,
    /** Gateway JWT `sub`; activity/search consumers correlate human actors without leaking PII breadth. */
    public readonly actorUserId?: string,
  ) {}
}
