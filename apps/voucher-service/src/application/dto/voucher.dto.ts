/** Read model for presenters — not the aggregate. */
export interface VoucherDto {
  id: string;
  retailerId: string;
  clientId: string;
  code: string;
  valueMinor: string;
  currency: string;
  expiresAtUnix: number;
  status: 'ISSUED' | 'REDEEMED' | 'EXPIRED';
}
