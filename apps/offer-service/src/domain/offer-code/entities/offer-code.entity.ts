import { CodeStatus } from '../value-objects/code-status.vo';

/**
 * OfferCode — Entity. Has identity (`code`) and a small state machine.
 *
 * It is NOT an aggregate root — it is part of the Offer aggregate. All state
 * transitions go through methods here, but persistence is driven by the
 * Offer aggregate's repository (single transactional boundary).
 */
export class OfferCode {
  private constructor(
    public readonly code: string,
    private _status: CodeStatus,
    private _reservedBy: string | null,
    private _reservedAt: Date | null,
    private _redeemedBy: string | null,
    private _redeemedAt: Date | null,
  ) {}

  static fresh(code: string): OfferCode {
    return new OfferCode(code, 'AVAILABLE', null, null, null, null);
  }

  static rehydrate(state: {
    code: string; status: CodeStatus;
    reservedBy: string | null; reservedAt: Date | null;
    redeemedBy: string | null; redeemedAt: Date | null;
  }): OfferCode {
    return new OfferCode(state.code, state.status, state.reservedBy, state.reservedAt, state.redeemedBy, state.redeemedAt);
  }

  get status(): CodeStatus     { return this._status; }
  get reservedBy(): string | null { return this._reservedBy; }
  get reservedAt(): Date | null { return this._reservedAt; }
  get redeemedBy(): string | null { return this._redeemedBy; }
  get redeemedAt(): Date | null   { return this._redeemedAt; }

  reserve(sagaId: string, now: Date) {
    if (this._status !== 'AVAILABLE') throw new InvalidCodeTransition(`cannot reserve from ${this._status}`);
    this._status = 'RESERVED';
    this._reservedBy = sagaId;
    this._reservedAt = now;
  }

  release(sagaId: string) {
    if (this._status !== 'RESERVED') return;            // idempotent
    if (this._reservedBy !== sagaId)  return;            // not ours to release
    this._status = 'AVAILABLE';
    this._reservedBy = null;
    this._reservedAt = null;
  }

  redeem(clientId: string, now: Date) {
    if (this._status !== 'RESERVED') throw new InvalidCodeTransition(`cannot redeem from ${this._status}`);
    this._status = 'REDEEMED';
    this._redeemedBy = clientId;
    this._redeemedAt = now;
  }

  void() {
    if (this._status === 'REDEEMED') throw new InvalidCodeTransition('cannot void redeemed code');
    this._status = 'VOIDED';
  }
}

export class InvalidCodeTransition extends Error {
  constructor(msg: string) { super(msg); this.name = 'InvalidCodeTransition'; }
}
