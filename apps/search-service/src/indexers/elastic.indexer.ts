import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Client } from '@elastic/elasticsearch';

/**
 * Search indexes are DENORMALIZED PROJECTIONS, not normalized DBs.
 *
 * For an offer search, the user wants to filter by retailer name, category,
 * tag, location — none of which live in offer-service's database. Doing a
 * JOIN across services is a non-starter. Instead the search index stores a
 * FLATTENED document containing everything needed to answer the query:
 *
 *   {
 *     id, title, description, price, retailerId,
 *     retailerName, retailerCategoryNames, retailerTagNames,
 *     locationGeoPoints[]
 *   }
 *
 * This is "embedded data, eventual consistency". When the retailer renames,
 * an event triggers a partial update of every offer document for that
 * retailer. There is a window where the search shows the old name —
 * acceptable for search, unacceptable for billing.
 *
 * KEY INSIGHT: choosing what to denormalize is a product decision. Rule of
 * thumb: if the field is shown in search results, embed it. If it's only
 * used post-click, look it up by ID.
 */
@Injectable()
export class ElasticIndexer implements OnModuleInit {
  private readonly log = new Logger(ElasticIndexer.name);
  private es!: Client;

  async onModuleInit() {
    this.es = new Client({ node: process.env.ELASTIC_URL ?? 'http://localhost:9200' });
    await this.ensureIndex('offers', {
      properties: {
        id: { type: 'keyword' },
        title: { type: 'text', fields: { suggest: { type: 'completion' } } },
        description: { type: 'text' },
        retailerId: { type: 'keyword' },
        retailerName: { type: 'text', fields: { keyword: { type: 'keyword' } } },
        categoryNames: { type: 'keyword' },
        tagNames: { type: 'keyword' },
        priceMinor: { type: 'long' },
        currency: { type: 'keyword' },
        status: { type: 'keyword' },
        expiresAt: { type: 'date' },
        rankScore: { type: 'double' },
        geoPoints: { type: 'geo_point' },
      },
    });
  }

  private async ensureIndex(name: string, mappings: any) {
    const exists = await this.es.indices.exists({ index: name });
    if (!exists) {
      await this.es.indices.create({ index: name, mappings });
      this.log.log(`created index ${name}`);
    }
  }

  async indexOffer(doc: any) {
    await this.es.index({ index: 'offers', id: doc.id, document: doc, refresh: false });
  }

  async deleteOffer(id: string) {
    await this.es.delete({ index: 'offers', id }).catch(() => undefined);
  }

  async searchOffers(q: string, page = 0, size = 20, category?: string) {
    const trimmed = q?.trim?.() ?? '';
    const must: any[] = [];
    if (trimmed) must.push({ multi_match: { query: trimmed, fields: ['title^3', 'description', 'retailerName^2'] } });
    else must.push({ match_all: {} });

    const filterClause =
      category && category.trim().length > 0
        ? [{ terms: { categoryNames: category.split(',').map(s => s.trim()).filter(Boolean) } }]
        : [];

    const query =
      filterClause.length > 0
        ? { bool: { must, filter: filterClause } }
        : must.length === 1 && must[0].match_all
          ? must[0]
          : ({ bool: { must } } as const);

    const res = await this.es.search({
      index: 'offers',
      from: page * size,
      size,
      query: query as any,
    });
    return res.hits.hits.map(h => h._source);
  }

  async autocomplete(prefix: string) {
    const res = await this.es.search({
      index: 'offers',
      suggest: {
        s: { prefix, completion: { field: 'title.suggest', size: 10 } },
      },
    });
    return (res.suggest as any)?.s?.[0]?.options ?? [];
  }
}
