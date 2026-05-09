import { OfferAggregate } from '../../domain/offer/entities/offer.aggregate';
import { OfferDto } from '../dto/offer.dto';
import { OfferMapper } from './offer.mapper';

/**
 * Denormalized Elasticsearch document for the search projector.
 * Retailer names enrich later via `retailer.updated` fan-out (not implemented in skeleton).
 */
export function offerToSearchDocument(o: OfferAggregate | OfferDto): Record<string, unknown> {
  const dto = o instanceof OfferAggregate ? OfferMapper.toDto(o) : o;
  return {
    id: dto.id,
    title: dto.title,
    description: dto.description,
    retailerId: dto.retailerId,
    retailerName: '',
    categoryNames: [],
    tagNames: [],
    priceMinor: dto.priceMinor,
    currency: dto.currency,
    status: dto.status,
    expiresAt: new Date(dto.expiresAtUnix * 1000).toISOString(),
    remainingCodes: dto.remainingCodes,
    totalCodes: dto.totalCodes,
  };
}
