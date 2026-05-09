import { Money } from '../value-objects/money.vo';
import { OfferStatus } from '../value-objects/offer-status.vo';
import { OfferCode } from '../../offer-code/entities/offer-code.entity';
import { OfferPolicies } from '../policies/offer.policies';
import {
  DomainEvent,
  OfferCreated,
  OfferUpdated,
  OfferArchived,
  OfferExpired,
  OfferDepleted,
  OfferCodesUploaded,
  OfferCodeReserved,
  OfferCodeReleased,
  OfferRedeemed,
} from '../events/offer.events';

export type OfferCodeStorageMode = 'embedded' | 'relational';

/**
 * Offer Aggregate Root.
 *
 *  - **Embedded** mode: codes ride in the JSON snapshot (classroom scale).
 *  - **Relational** mode: physical rows in `offer_codes` while the snapshot
 *    keeps denormalized counters for projections (enterprise scale).
 *
 * Redemption uses `SKIP LOCKED` outside the aggregate (orchestrator + pool service).
 */
export class OfferAggregate {
  private events: DomainEvent[] = [];

  private constructor(
    public readonly id: string,
    public readonly retailerId: string,
    private _title: string,
    private _description: string,
    private _price: Money,
    private _discount: Money,
    private _codes: OfferCode[],
    private _status: OfferStatus,
    private _expiresAt: Date,
    public readonly createdAt: Date,
    private readonly _codeStorage: OfferCodeStorageMode,
    /** Denormalized relational counters (periodically reconciled from Postgres). */
    private _relationalTotal: number,
    private _relationalAvailable: number,
  ) {}

  static create(input: {
    id: string;
    retailerId: string;
    title: string;
    description: string;
    price: Money;
    discount: Money;
    totalCodes: number;
    expiresAt: Date;
    now: Date;
    codeFactory: () => string;
    explicitCodes?: string[];
  }): OfferAggregate {
    if (!OfferPolicies.discountIsLessThanPrice(input.price, input.discount)) {
      throw new Error('discount must be smaller than price');
    }
    if (!OfferPolicies.expiryIsInFuture(input.expiresAt, input.now)) {
      throw new Error('expiry must be in the future');
    }
    if (!OfferPolicies.hasEnoughCodes(input.totalCodes)) {
      throw new Error('totalCodes out of range');
    }

    let codes: OfferCode[];
    if (input.explicitCodes?.length) {
      if (input.explicitCodes.length !== input.totalCodes) {
        throw new Error('explicitCodes length must equal totalCodes');
      }
      codes = input.explicitCodes.map(c => OfferCode.fresh(c));
    } else {
      codes = Array.from({ length: input.totalCodes }, () => OfferCode.fresh(input.codeFactory()));
    }

    const initAvail = codes.filter(c => c.status === 'AVAILABLE').length;
    const offer = new OfferAggregate(
      input.id,
      input.retailerId,
      input.title,
      input.description,
      input.price,
      input.discount,
      codes,
      'ACTIVE',
      input.expiresAt,
      input.now,
      'embedded',
      codes.length,
      initAvail,
    );
    offer.record(new OfferCreated(offer.id, offer.retailerId, offer.title, codes.length, offer.expiresAt));
    return offer;
  }

  static fromSnapshot(s: OfferSnapshot): OfferAggregate {
    const mode: OfferCodeStorageMode = s.codeStorage ?? 'embedded';
    if (mode === 'relational') {
      return new OfferAggregate(
        s.id,
        s.retailerId,
        s.title,
        s.description,
        Money.of(s.priceMinor, s.currency),
        Money.of(s.discountMinor, s.currency),
        [],
        s.status,
        new Date(s.expiresAtMs),
        new Date(s.createdAtMs),
        'relational',
        Number(s.relationalTotalCodes ?? 0),
        Number(s.relationalAvailableCodes ?? 0),
      );
    }

    const codes = (s.codes ?? []).map(c => OfferCode.rehydrate(c));
    const initAvail = codes.filter(c => c.status === 'AVAILABLE').length;

    return new OfferAggregate(
      s.id,
      s.retailerId,
      s.title,
      s.description,
      Money.of(s.priceMinor, s.currency),
      Money.of(s.discountMinor, s.currency),
      codes,
      s.status,
      new Date(s.expiresAtMs),
      new Date(s.createdAtMs),
      'embedded',
      codes.length,
      initAvail,
    );
  }

  toSnapshot(): OfferSnapshot {
    const base = {
      id: this.id,
      retailerId: this.retailerId,
      title: this._title,
      description: this._description,
      priceMinor: Number(this._price.amountMinor),
      discountMinor: Number(this._discount.amountMinor),
      currency: this._price.currency,
      status: this._status,
      expiresAtMs: this._expiresAt.getTime(),
      createdAtMs: this.createdAt.getTime(),
      codes:
        this._codeStorage === 'relational'
          ? []
          : this._codes.map(c => ({
              code: c.code,
              status: c.status,
              reservedBy: c.reservedBy,
              reservedAt: c.reservedAt,
              redeemedBy: c.redeemedBy,
              redeemedAt: c.redeemedAt,
            })),
      codeStorage: this._codeStorage === 'relational' ? ('relational' as const) : undefined,
      relationalTotalCodes: this._codeStorage === 'relational' ? this._relationalTotal : undefined,
      relationalAvailableCodes: this._codeStorage === 'relational' ? this._relationalAvailable : undefined,
    };
    return base;
  }

  get usesRelationalCodes(): boolean {
    return this._codeStorage === 'relational';
  }

  hydrateRelationalCounters(total: number, available: number) {
    if (this._codeStorage !== 'relational') return;
    this._relationalTotal = total;
    this._relationalAvailable = available;
  }

  markRelationallyDepleted() {
    if (this._status !== 'ACTIVE') return;
    this._status = 'DEPLETED';
    this.record(new OfferDepleted(this.id));
  }

  applyExternalReservation(code: string, sagaId: string, now: Date) {
    if (this._codeStorage !== 'relational') throw new Error('offer uses embedded codes');
    this.assertRedeemable(now);
    if ((this._relationalAvailable ?? 0) <= 0) {
      this._status = 'DEPLETED';
      this.record(new OfferDepleted(this.id));
      throw new Error('no available codes');
    }
    this._relationalAvailable--;
    this.record(new OfferCodeReserved(this.id, code, sagaId));
  }

  applyExternalRelease(code: string, sagaId: string) {
    if (this._codeStorage !== 'relational') throw new Error('offer uses embedded codes');
    /** Pool row is authoritative; aggregate only emits integration signal + fixes counter. */
    this._relationalAvailable++;
    this.record(new OfferCodeReleased(this.id, code, sagaId));
  }

  finalizeExternalRedemption(code: string, clientId: string, now: Date, inventoryExhausted: boolean) {
    if (this._codeStorage !== 'relational') throw new Error('offer uses embedded codes');
    this.assertRedeemable(now);
    this.record(new OfferRedeemed(this.id, code, clientId));
    if (inventoryExhausted && this._status === 'ACTIVE') {
      this._status = 'DEPLETED';
      this.record(new OfferDepleted(this.id));
    }
  }

  updateTitle(title: string) {
    if (!title.trim()) throw new Error('title required');
    this._title = title;
    this.record(new OfferUpdated(this.id, { title }));
  }

  updateDescription(description: string) {
    this._description = description;
    this.record(new OfferUpdated(this.id, { description }));
  }

  archive(reason: string) {
    if (this._status === 'ARCHIVED') return;
    this._status = 'ARCHIVED';
    this.record(new OfferArchived(this.id, reason));
  }

  uploadAdditionalCodes(newCodes: string[]) {
    if (this._codeStorage === 'relational') {
      throw new Error('relational offers load codes via bulk seed / ingestion pipeline');
    }
    if (this._status !== 'ACTIVE') throw new Error(`cannot add codes to ${this._status}`);
    for (const c of newCodes) this._codes.push(OfferCode.fresh(c));
    this.record(new OfferCodesUploaded(this.id, newCodes.length));
    this._relationalAvailable = this._codes.filter(x => x.status === 'AVAILABLE').length;
    this._relationalTotal = this._codes.length;
  }

  reserveCode(sagaId: string, now: Date): string {
    if (this._codeStorage !== 'relational') {
      return this.reserveEmbeddedCode(sagaId, now);
    }
    throw new Error('relational offers reserve via Postgres pool orchestration');
  }

  private reserveEmbeddedCode(sagaId: string, now: Date): string {
    this.assertRedeemable(now);
    const free = this._codes.find(c => c.status === 'AVAILABLE');
    if (!free) {
      this._status = 'DEPLETED';
      this.record(new OfferDepleted(this.id));
      throw new Error('no available codes');
    }
    free.reserve(sagaId, now);
    this.record(new OfferCodeReserved(this.id, free.code, sagaId));
    this._relationalAvailable = this._codes.filter(x => x.status === 'AVAILABLE').length;
    return free.code;
  }

  releaseCode(code: string, sagaId: string) {
    if (this._codeStorage === 'relational') {
      this.applyExternalRelease(code, sagaId);
      return;
    }
    const c = this._codes.find(x => x.code === code);
    if (!c) return;
    const wasReserved = c.status === 'RESERVED' && c.reservedBy === sagaId;
    c.release(sagaId);
    if (wasReserved) this.record(new OfferCodeReleased(this.id, code, sagaId));
    this._relationalAvailable = this._codes.filter(x => x.status === 'AVAILABLE').length;
  }

  finalizeRedemption(code: string, clientId: string, now: Date) {
    if (this._codeStorage === 'relational') {
      throw new Error('relational offers finalize via pool orchestration');
    }
    const c = this._codes.find(x => x.code === code);
    if (!c) throw new Error('code not found');
    c.redeem(clientId, now);
    this.record(new OfferRedeemed(this.id, code, clientId));
    this._relationalAvailable = this._codes.filter(x => x.status === 'AVAILABLE').length;
    if (this._codes.every(x => x.status === 'REDEEMED' || x.status === 'VOIDED')) {
      this._status = 'DEPLETED';
      this.record(new OfferDepleted(this.id));
    }
  }

  markExpiredIfPast(now: Date) {
    if (this._status === 'ACTIVE' && this._expiresAt.getTime() <= now.getTime()) {
      this._status = 'EXPIRED';
      this.record(new OfferExpired(this.id));
    }
  }

  get status() {
    return this._status;
  }
  get title() {
    return this._title;
  }
  get description() {
    return this._description;
  }
  get price() {
    return this._price;
  }
  get discount() {
    return this._discount;
  }
  get expiresAt() {
    return this._expiresAt;
  }
  get codes(): readonly OfferCode[] {
    return this._codes;
  }

  get remainingCodes(): number {
    return this._codeStorage === 'relational'
      ? this._relationalAvailable
      : this._codes.filter(c => c.status === 'AVAILABLE').length;
  }

  get effectiveTotalCodes(): number {
    return this._codeStorage === 'relational' ? this._relationalTotal : this._codes.length;
  }

  pullEvents(): DomainEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  private record(e: DomainEvent) {
    this.events.push(e);
  }

  private assertRedeemable(now: Date) {
    if (this._status === 'EXPIRED' || this._expiresAt.getTime() <= now.getTime()) {
      this._status = 'EXPIRED';
      throw new Error('offer expired');
    }
    if (this._status !== 'ACTIVE') throw new Error(`offer is ${this._status}`);
  }
}

export interface OfferSnapshot {
  id: string;
  retailerId: string;
  title: string;
  description: string;
  priceMinor: number;
  discountMinor: number;
  currency: string;
  status: OfferStatus;
  expiresAtMs: number;
  createdAtMs: number;
  codeStorage?: OfferCodeStorageMode;
  relationalTotalCodes?: number;
  relationalAvailableCodes?: number;
  codes?: {
    code: string;
    status: import('../../offer-code/value-objects/code-status.vo').CodeStatus;
    reservedBy: string | null;
    reservedAt: Date | null;
    redeemedBy: string | null;
    redeemedAt: Date | null;
  }[];
}
