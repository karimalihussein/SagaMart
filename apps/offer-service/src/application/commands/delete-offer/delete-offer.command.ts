/** Soft-delete via domain `archive`; correlation threads into outbox relay headers. */
export class DeleteOfferCommand {
  constructor(
    public readonly offerId: string,
    public readonly reason: string,
    public readonly correlationId?: string,
  ) {}
}
