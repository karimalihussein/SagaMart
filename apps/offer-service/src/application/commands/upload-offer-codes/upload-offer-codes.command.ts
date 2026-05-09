export class UploadOfferCodesCommand {
  constructor(
    public readonly offerId: string,
    public readonly codes: string[],
    public readonly correlationId?: string,
  ) {}
}
