export class IssueVoucherCommand {
  constructor(
    public readonly retailerId: string,
    public readonly clientId: string,
    public readonly valueMinor: bigint,
    public readonly currency: string,
    public readonly expiresAtUnix: number,
    public readonly correlationId?: string,
    public readonly voucherId?: string,
    public readonly code?: string,
  ) {}
}
