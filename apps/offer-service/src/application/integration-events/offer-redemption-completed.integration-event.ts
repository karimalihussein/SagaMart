/** Application-level integration signal for saga side-effects (optional analytics). */
export class OfferRedemptionCompletedIntegrationEvent {
  constructor(
    public readonly redemptionId: string,
    public readonly offerId: string,
    public readonly clientId: string,
    public readonly code: string,
    public readonly correlationId: string,
    public readonly transactionId?: string,
  ) {}
}
