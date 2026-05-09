import { Controller, Get, Query } from '@nestjs/common';
import { ElasticIndexer } from '../indexers/elastic.indexer';

/**
 * Search-service exposes a tiny HTTP API only because the gateway needs to
 * reach it for full-text queries. Everything else (writes/projections) is
 * event-driven. We could equally have used gRPC; HTTP is fine here because
 * search results are user-facing and the response shape is loose.
 */
@Controller('search')
export class SearchController {
  constructor(private readonly indexer: ElasticIndexer) {}

  @Get('offers')
  search(
    @Query('q') q = '',
    @Query('page') page = '0',
    @Query('size') size = '20',
    @Query('category') category?: string,
  ) {
    return this.indexer.searchOffers(q, Number(page), Number(size), category);
  }

  @Get('autocomplete')
  autocomplete(@Query('q') q = '') {
    return this.indexer.autocomplete(q);
  }
}
