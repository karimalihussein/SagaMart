/** Text search locally via list-all filter (Elasticsearch lives in search-service). */
export class SearchOffersQuery {
  constructor(
    public readonly retailerId: string | undefined,
    public readonly titleContains: string | undefined,
    public readonly page: number,
    public readonly size: number,
  ) {}
}
