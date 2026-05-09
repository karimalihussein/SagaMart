export type VoucherStatus = 'ISSUED' | 'REDEEMED' | 'EXPIRED';

export abstract class VoucherDomainEvent {
  constructor(public readonly occurredAt = new Date()) {}
  abstract readonly type: string;
}

export class VoucherIssued extends VoucherDomainEvent {
  readonly type = 'voucher.issued';
  constructor(
    public readonly voucherId: string,
    public readonly retailerId: string,
    public readonly clientId: string,
    public readonly code: string,
  ) {
    super();
  }
}

export class VoucherRedeemed extends VoucherDomainEvent {
  readonly type = 'voucher.redeemed';
  constructor(
    public readonly voucherId: string,
    public readonly retailerId: string,
    public readonly clientId: string,
    public readonly code: string,
  ) {
    super();
  }
}

export class VoucherExpired extends VoucherDomainEvent {
  readonly type = 'voucher.expired';
  constructor(public readonly voucherId: string, public readonly clientId: string) {
    super();
  }
}
