export class ListOffersQuery {
  constructor(
    public readonly retailerId: string | undefined,
    public readonly page: number,
    public readonly size: number,
  ) {}
}
