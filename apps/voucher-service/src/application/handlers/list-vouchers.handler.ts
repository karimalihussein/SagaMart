import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { ListVouchersQuery } from '../queries/list-vouchers/list-vouchers.query';
import { VOUCHER_REPOSITORY, VoucherRepository } from '../../domain/voucher/voucher.repository';
import { VoucherPresentationMapper } from '../mappers/voucher.presentation-mapper';
import { VoucherDto } from '../dto/voucher.dto';

export interface ListVouchersResult {
  items: VoucherDto[];
  total: number;
}

@QueryHandler(ListVouchersQuery)
export class ListVouchersHandler implements IQueryHandler<ListVouchersQuery, ListVouchersResult> {
  constructor(@Inject(VOUCHER_REPOSITORY) private readonly repo: VoucherRepository) {}

  async execute(q: ListVouchersQuery): Promise<ListVouchersResult> {
    const row = await this.repo.list({ clientId: q.clientId }, q.page, q.size);
    return { items: row.items.map(VoucherPresentationMapper.toDto), total: row.total };
  }
}
