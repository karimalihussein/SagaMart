export type RedeemOfferResultStatus = 'SUCCESS' | 'FAILED' | 'PENDING';

export interface RedeemOfferResultDto {
  redemptionId: string;
  offerCode: string;
  status: RedeemOfferResultStatus;
  failureReason?: string;
  /** Populated only on SUCCESS — IDs come from client-service appended ledger semantics. */
  transactionId?: string;
}
