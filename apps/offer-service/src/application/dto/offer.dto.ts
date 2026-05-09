import { OfferStatus } from '../../domain/offer/value-objects/offer-status.vo';

/** Read / transport-oriented shape for offer use-cases — not a domain model. */
export interface OfferDto {
  id: string;
  retailerId: string;
  title: string;
  description: string;
  priceMinor: number;
  discountMinor: number;
  currency: string;
  totalCodes: number;
  remainingCodes: number;
  status: OfferStatus;
  expiresAtUnix: number;
}
