import type { VoucherLifecycleStatus } from './value-objects/voucher-status.vo';

export interface VoucherSnapshot {
  id: string;
  retailerId: string;
  clientId: string;
  code: string;
  valueMinor: string;
  currency: string;
  expiresAtMs: number;
  issuedAtMs: number;
  status: VoucherLifecycleStatus;
}
