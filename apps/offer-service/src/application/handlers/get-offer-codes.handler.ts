import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetOfferCodesQuery } from '../queries/get-offer-codes/get-offer-codes.query';
import { OFFER_REPOSITORY, OfferRepository } from '../../domain/offer/offer.repository';
import { OfferCodesPoolService } from '../../infrastructure/persistence/offer-codes-pool.service';

export interface OfferCodeRow {
  code: string;
  status: string;
}

@QueryHandler(GetOfferCodesQuery)
export class GetOfferCodesHandler implements IQueryHandler<GetOfferCodesQuery, OfferCodeRow[]> {
  constructor(
    @Inject(OFFER_REPOSITORY) private readonly repo: OfferRepository,
    private readonly pool: OfferCodesPoolService,
  ) {}

  async execute(q: GetOfferCodesQuery): Promise<OfferCodeRow[]> {
    const offer = await this.repo.findById(q.offerId);
    if (!offer) return [];
    if (offer.usesRelationalCodes) {
      return this.pool.listSlice(q.offerId, 500, 0);
    }
    return offer.codes.map(c => ({ code: c.code, status: c.status }));
  }
}
