import { VoucherAggregate } from '../../domain/voucher/entities/voucher.aggregate';
import { VoucherDto } from '../dto/voucher.dto';

export const VoucherPresentationMapper = {
  toDto(v: VoucherAggregate): VoucherDto {
    const s = v.toSnapshot();
    return {
      id: s.id,
      retailerId: s.retailerId,
      clientId: s.clientId,
      code: s.code,
      valueMinor: s.valueMinor,
      currency: s.currency,
      expiresAtUnix: Math.floor(s.expiresAtMs / 1000),
      status: s.status,
    };
  },
};
