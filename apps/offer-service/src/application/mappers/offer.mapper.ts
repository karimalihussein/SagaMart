import { OfferAggregate } from '../../domain/offer/entities/offer.aggregate';
import { OfferDto } from '../dto/offer.dto';

/**
 * Mapper between the domain aggregate and the read-side DTO.
 *
 * Mappers go in the application layer because they're a USE-CASE concern
 * (different use-cases may need different DTO shapes). The domain doesn't
 * know about DTOs at all.
 */
export const OfferMapper = {
  toDto(o: OfferAggregate): OfferDto {
    return {
      id: o.id,
      retailerId: o.retailerId,
      title: o.title,
      description: o.description,
      priceMinor: Number(o.price.amountMinor),
      discountMinor: Number(o.discount.amountMinor),
      currency: o.price.currency,
      totalCodes: o.effectiveTotalCodes,
      remainingCodes: o.remainingCodes,
      status: o.status,
      expiresAtUnix: Math.floor(o.expiresAt.getTime() / 1000),
    };
  },
};
