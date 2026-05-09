import { VoucherDomainEvent, VoucherIssued, VoucherRedeemed, VoucherExpired } from '../events/voucher.events';
import type { VoucherSnapshot } from '../voucher-snapshot.interface';
import type { VoucherLifecycleStatus } from '../value-objects/voucher-status.vo';

export type { VoucherSnapshot };

export class VoucherAggregate {
  private events: VoucherDomainEvent[] = [];

  private constructor(
    public readonly id: string,
    public readonly retailerId: string,
    public readonly clientId: string,
    public readonly code: string,
    private _valueMinor: bigint,
    private _currency: string,
    private _expiresAt: Date,
    private _status: VoucherLifecycleStatus,
    public readonly issuedAt: Date,
  ) {}

  static issue(input: {
    id: string;
    retailerId: string;
    clientId: string;
    code: string;
    valueMinor: bigint;
    currency: string;
    expiresAt: Date;
    now: Date;
  }): VoucherAggregate {
    const v = new VoucherAggregate(
      input.id,
      input.retailerId,
      input.clientId,
      input.code,
      input.valueMinor,
      input.currency,
      input.expiresAt,
      'ISSUED',
      input.now,
    );
    v.record(new VoucherIssued(v.id, v.retailerId, v.clientId, v.code));
    return v;
  }

  static fromSnapshot(s: VoucherSnapshot): VoucherAggregate {
    return new VoucherAggregate(
      s.id,
      s.retailerId,
      s.clientId,
      s.code,
      BigInt(s.valueMinor),
      s.currency,
      new Date(s.expiresAtMs),
      s.status,
      new Date(s.issuedAtMs),
    );
  }

  toSnapshot(): VoucherSnapshot {
    return {
      id: this.id,
      retailerId: this.retailerId,
      clientId: this.clientId,
      code: this.code,
      valueMinor: String(this._valueMinor),
      currency: this._currency,
      expiresAtMs: this._expiresAt.getTime(),
      issuedAtMs: this.issuedAt.getTime(),
      status: this._status,
    };
  }

  get status() {
    return this._status;
  }
  get valueMinor(): bigint {
    return this._valueMinor;
  }
  get currency() {
    return this._currency;
  }
  get expiresAt() {
    return this._expiresAt;
  }

  redeem(actorClientId: string, now: Date): { ok: true } | { ok: false; reason: string } {
    if (this._expiresAt.getTime() < now.getTime()) {
      if (this._status === 'ISSUED') {
        this._status = 'EXPIRED';
        this.record(new VoucherExpired(this.id, this.clientId));
      }
      return { ok: false, reason: 'expired' };
    }
    if (this.clientId !== actorClientId) return { ok: false, reason: 'not_owner' };
    if (this._status === 'REDEEMED') return { ok: false, reason: 'already_redeemed' };
    if (this._status === 'EXPIRED') return { ok: false, reason: 'expired' };
    this._status = 'REDEEMED';
    this.record(new VoucherRedeemed(this.id, this.retailerId, this.clientId, this.code));
    return { ok: true };
  }

  pullEvents(): VoucherDomainEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  private record(e: VoucherDomainEvent) {
    this.events.push(e);
  }
}
