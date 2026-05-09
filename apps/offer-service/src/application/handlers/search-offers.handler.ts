import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { SearchOffersQuery } from '../queries/search-offers/search-offers.query';
import { OfferDto } from '../dto/offer.dto';
import { OfferMapper } from '../mappers/offer.mapper';
import { OFFER_REPOSITORY, OfferRepository } from '../../domain/offer/offer.repository';

/** Local filter before Elasticsearch-backed search exists on read path. */
@QueryHandler(SearchOffersQuery)
export class SearchOffersHandler implements IQueryHandler<SearchOffersQuery, { items: OfferDto[]; total: number }> {
  constructor(@Inject(OFFER_REPOSITORY) private readonly repo: OfferRepository) {}

  async execute(q: SearchOffersQuery): Promise<{ items: OfferDto[]; total: number }> {
    const chunk = 500;
    let page = 0;
    const matches: OfferDto[] = [];
    const needle = q.titleContains?.trim().toLowerCase();
    // Scan pages — educational only; production uses search-service + ES.
    while (true) {
      const { items, total } = await this.repo.list({ retailerId: q.retailerId }, page, chunk);
      for (const o of items) {
        const dto = OfferMapper.toDto(o);
        if (!needle || dto.title.toLowerCase().includes(needle) || dto.description.toLowerCase().includes(needle)) {
          matches.push(dto);
        }
      }
      if ((page + 1) * chunk >= total) break;
      page++;
    }
    const slice = matches.slice(q.page * q.size, q.page * q.size + q.size);
    return { items: slice, total: matches.length };
  }
}
