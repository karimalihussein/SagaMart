/** Reserved for internal saga / ops — releases a RESERVED code back to AVAILABLE. */
export class ReleaseOfferCodeCommand {
  constructor(
    public readonly offerId: string,
    public readonly code: string,
    public readonly sagaId: string,
    public readonly correlationId?: string,
  ) {}
}
