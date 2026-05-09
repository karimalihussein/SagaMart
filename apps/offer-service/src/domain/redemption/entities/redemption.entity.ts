/**
 * Redemption — a value-typed record of one redemption attempt + saga state.
 *
 * It is NOT a DDD aggregate per se; we model it as an entity inside the
 * `redemption` subdomain to keep the saga's state explicit and queryable
 * (operations need to know "which sagas are stuck"). It is persisted in a
 * separate table and is the source of truth for orchestrator state.
 */

export type RedemptionStatus =
  | 'PENDING'         // saga started
  | 'CODE_RESERVED'   // step 1 done
  | 'TX_RECORDED'     // step 2 done
  | 'COMPLETED'       // success terminal
  | 'COMPENSATING'    // failure mid-flight, rolling back
  | 'FAILED'          // failure terminal
  | 'STUCK';          // compensation failed — needs ops

export class Redemption {
  private constructor(
    public readonly id: string,            // sagaId
    public readonly offerId: string,
    public readonly clientId: string,
    public readonly idempotencyKey: string,
    public readonly correlationId: string,
    private _status: RedemptionStatus,
    private _reservedCode: string | null,
    private _transactionId: string | null,
    private _failureReason: string | null,
    private _completedSteps: string[],
    public readonly createdAt: Date,
  ) {}

  static start(input: {
    id: string; offerId: string; clientId: string;
    idempotencyKey: string; correlationId: string; now: Date;
  }): Redemption {
    return new Redemption(
      input.id, input.offerId, input.clientId,
      input.idempotencyKey, input.correlationId,
      'PENDING', null, null, null, [], input.now,
    );
  }

  static fromSnapshot(s: RedemptionSnapshot): Redemption {
    return new Redemption(
      s.id, s.offerId, s.clientId, s.idempotencyKey, s.correlationId,
      s.status, s.reservedCode, s.transactionId, s.failureReason,
      [...s.completedSteps], new Date(s.createdAtMs),
    );
  }

  toSnapshot(): RedemptionSnapshot {
    return {
      id: this.id, offerId: this.offerId, clientId: this.clientId,
      idempotencyKey: this.idempotencyKey, correlationId: this.correlationId,
      status: this._status,
      reservedCode: this._reservedCode,
      transactionId: this._transactionId,
      failureReason: this._failureReason,
      completedSteps: [...this._completedSteps],
      createdAtMs: this.createdAt.getTime(),
    };
  }

  get status() { return this._status; }
  get reservedCode() { return this._reservedCode; }
  get transactionId() { return this._transactionId; }
  get failureReason() { return this._failureReason; }
  get completedSteps(): readonly string[] { return this._completedSteps; }

  markCodeReserved(code: string)        { this._reservedCode = code; this._status = 'CODE_RESERVED'; this._completedSteps.push('reserve_code'); }
  markTransactionRecorded(txId: string) { this._transactionId = txId;  this._status = 'TX_RECORDED'; this._completedSteps.push('record_transaction'); }
  markCompleted()                       { this._status = 'COMPLETED'; this._completedSteps.push('finalize'); }
  markCompensating(reason: string)      { this._status = 'COMPENSATING'; this._failureReason = reason; }
  markFailed(reason: string)            { this._status = 'FAILED'; this._failureReason ??= reason; }
  markStuck(reason: string)             { this._status = 'STUCK'; this._failureReason ??= reason; }
}

export interface RedemptionSnapshot {
  id: string;
  offerId: string;
  clientId: string;
  idempotencyKey: string;
  correlationId: string;
  status: RedemptionStatus;
  reservedCode: string | null;
  transactionId: string | null;
  failureReason: string | null;
  completedSteps: string[];
  createdAtMs: number;
}
