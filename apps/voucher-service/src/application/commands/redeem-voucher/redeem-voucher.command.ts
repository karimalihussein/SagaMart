export class RedeemVoucherCommand {
  constructor(
    public readonly code: string,
    public readonly clientId: string,
    public readonly idempotencyKey: string,
    public readonly correlationId?: string,
  ) {}
}
