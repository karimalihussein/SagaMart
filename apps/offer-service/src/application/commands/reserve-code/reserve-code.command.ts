/** Reserve next available code for a saga coordinator (normally used only by redemption orchestrator). */
export class ReserveOfferCodeCommand {
  constructor(
    public readonly offerId: string,
    public readonly sagaId: string,
    public readonly correlationId?: string,
  ) {}
}
