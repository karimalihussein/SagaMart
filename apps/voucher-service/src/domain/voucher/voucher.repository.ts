import { VoucherAggregate } from './entities/voucher.aggregate';

export const VOUCHER_REPOSITORY = Symbol('VOUCHER_REPOSITORY');

export interface OutboxEnvelope {
  id: string;
  type: string;
  payload: unknown;
  occurredAt: Date;
  correlationId?: string;
}

export interface VoucherRepository {
  save(voucher: VoucherAggregate, outbox: OutboxEnvelope[]): Promise<void>;
  findById(id: string): Promise<VoucherAggregate | null>;
  findByCode(code: string): Promise<VoucherAggregate | null>;
  list(filter: { clientId?: string }, page: number, size: number): Promise<{ items: VoucherAggregate[]; total: number }>;
}
