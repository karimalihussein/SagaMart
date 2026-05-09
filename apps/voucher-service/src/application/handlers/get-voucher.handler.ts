import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { GetVoucherQuery } from '../queries/get-voucher/get-voucher.query';
import { VoucherRepository, VOUCHER_REPOSITORY } from '../../domain/voucher/voucher.repository';
import { VoucherDto } from '../dto/voucher.dto';
import { VoucherPresentationMapper } from '../mappers/voucher.presentation-mapper';

@QueryHandler(GetVoucherQuery)
export class GetVoucherHandler implements IQueryHandler<GetVoucherQuery, VoucherDto | null> {
  constructor(@Inject(VOUCHER_REPOSITORY) private readonly repo: VoucherRepository) {}

  async execute(q: GetVoucherQuery): Promise<VoucherDto | null> {
    const v = await this.repo.findById(q.id);
    return v ? VoucherPresentationMapper.toDto(v) : null;
  }
}
