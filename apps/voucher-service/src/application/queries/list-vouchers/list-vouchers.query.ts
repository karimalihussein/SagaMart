export class ListVouchersQuery {
  constructor(
    public readonly clientId: string | undefined,
    public readonly page: number,
    public readonly size: number,
  ) {}
}
