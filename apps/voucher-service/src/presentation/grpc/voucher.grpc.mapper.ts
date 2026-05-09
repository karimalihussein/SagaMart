import { VoucherDto } from '../../application/dto/voucher.dto';
import type { RedeemVoucherOutcome } from '../../application/orchestrators/voucher-redemption.orchestrator';
import type { ListVouchersResult } from '../../application/handlers/list-vouchers.handler';

const STATUS: Record<string, string> = {
  ISSUED: 'VOUCHER_STATUS_ISSUED',
  REDEEMED: 'VOUCHER_STATUS_REDEEMED',
  EXPIRED: 'VOUCHER_STATUS_EXPIRED',
};

export const VoucherGrpcPresentationMapper = {
  toVoucherMessage(dto: VoucherDto) {
    return {
      id: dto.id,
      retailer_id: dto.retailerId,
      client_id: dto.clientId,
      code: dto.code,
      value: { amount_minor: dto.valueMinor, currency: dto.currency },
      expires_at_unix: dto.expiresAtUnix,
      status: STATUS[dto.status] ?? 'VOUCHER_STATUS_UNSPECIFIED',
    };
  },

  voucherList(row: ListVouchersResult, page: number, size: number) {
    return {
      items: row.items.map(VoucherGrpcPresentationMapper.toVoucherMessage),
      meta: { page, size, total: row.total },
    };
  },

  redeemResponse(result: RedeemVoucherOutcome) {
    return {
      success: result.success,
      failure_reason: result.failureReason ?? '',
    };
  },
};
