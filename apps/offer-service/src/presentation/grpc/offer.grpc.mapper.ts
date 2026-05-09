import { OfferDto } from '../../application/dto/offer.dto';
import { RedeemOfferResultDto } from '../../application/dto/redeem-offer-result.dto';
import { ListOffersResultDto } from '../../application/handlers/list-offers.handler';

const STATUS_TO_PROTO: Record<string, string> = {
  DRAFT: 'OFFER_STATUS_DRAFT',
  ACTIVE: 'OFFER_STATUS_ACTIVE',
  EXPIRED: 'OFFER_STATUS_EXPIRED',
  DEPLETED: 'OFFER_STATUS_DEPLETED',
  ARCHIVED: 'OFFER_STATUS_ARCHIVED',
};

export const OfferGrpcPresentationMapper = {
  offer(dto: OfferDto) {
    return {
      id: dto.id,
      retailer_id: dto.retailerId,
      title: dto.title,
      description: dto.description,
      price: { amount_minor: String(dto.priceMinor), currency: dto.currency },
      discount: { amount_minor: String(dto.discountMinor), currency: dto.currency },
      total_codes: dto.totalCodes,
      remaining_codes: dto.remainingCodes,
      expires_at_unix: dto.expiresAtUnix,
      status: STATUS_TO_PROTO[dto.status] ?? 'OFFER_STATUS_UNSPECIFIED',
    };
  },

  offerList(row: ListOffersResultDto, page: number, size: number) {
    return {
      items: row.items.map(OfferGrpcPresentationMapper.offer),
      meta: {
        page,
        size,
        total: row.total,
      },
    };
  },

  redemption(res: RedeemOfferResultDto) {
    const status =
      res.status === 'SUCCESS'
        ? 'REDEMPTION_STATUS_SUCCESS'
        : res.status === 'FAILED'
          ? 'REDEMPTION_STATUS_FAILED'
          : 'REDEMPTION_STATUS_PENDING';
    return {
      redemption_id: res.redemptionId,
      offer_code: res.offerCode,
      status,
      failure_reason: res.failureReason ?? '',
      transaction_id: res.transactionId ?? '',
    };
  },
};
