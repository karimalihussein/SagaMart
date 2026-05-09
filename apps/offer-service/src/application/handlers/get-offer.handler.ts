import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetOfferQuery } from '../queries/get-offer/get-offer.query';
import { OfferDto } from '../dto/offer.dto';
import { OfferMapper } from '../mappers/offer.mapper';
import { OFFER_REPOSITORY, OfferRepository } from '../../domain/offer/offer.repository';

@QueryHandler(GetOfferQuery)
export class GetOfferHandler implements IQueryHandler<GetOfferQuery, OfferDto | null> {
  constructor(@Inject(OFFER_REPOSITORY) private readonly repo: OfferRepository) {}

  async execute(q: GetOfferQuery): Promise<OfferDto | null> {
    const offer = await this.repo.findById(q.id);
    return offer ? OfferMapper.toDto(offer) : null;
  }
}
