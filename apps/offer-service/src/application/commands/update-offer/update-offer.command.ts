export class UpdateOfferCommand {
  constructor(
    public readonly offerId: string,
    public readonly title?: string,
    public readonly description?: string,
    public readonly correlationId?: string,
  ) {}
}
