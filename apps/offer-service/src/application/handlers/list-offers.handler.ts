import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { ListOffersQuery } from '../queries/list-offers/list-offers.query';
import { OfferDto } from '../dto/offer.dto';
import { OfferMapper } from '../mappers/offer.mapper';
import { OFFER_REPOSITORY, OfferRepository } from '../../domain/offer/offer.repository';

export interface ListOffersResultDto {
  items: OfferDto[];
  total: number;
}

@QueryHandler(ListOffersQuery)
export class ListOffersHandler implements IQueryHandler<ListOffersQuery, ListOffersResultDto> {
  constructor(@Inject(OFFER_REPOSITORY) private readonly repo: OfferRepository) {}

  async execute(q: ListOffersQuery): Promise<ListOffersResultDto> {
    const { items, total } = await this.repo.list(
      { retailerId: q.retailerId },
      q.page,
      q.size,
    );
    return {
      items: items.map(OfferMapper.toDto),
      total,
    };
  }
}
