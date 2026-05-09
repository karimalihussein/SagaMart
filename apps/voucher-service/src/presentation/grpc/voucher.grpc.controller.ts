import { Controller } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { RpcException, GrpcMethod } from '@nestjs/microservices';
import { status } from '@grpc/grpc-js';
import { IssueVoucherCommand } from '../../application/commands/issue-voucher/issue-voucher.command';
import { RedeemVoucherCommand } from '../../application/commands/redeem-voucher/redeem-voucher.command';
import { GetVoucherQuery } from '../../application/queries/get-voucher/get-voucher.query';
import { ListVouchersQuery } from '../../application/queries/list-vouchers/list-vouchers.query';
import { VoucherGrpcPresentationMapper } from './voucher.grpc.mapper';

@Controller()
export class VoucherGrpcController {
  constructor(
    private readonly commands: CommandBus,
    private readonly queries: QueryBus,
  ) {}

  @GrpcMethod('VoucherService', 'IssueVoucher')
  async issue(req: any) {
    try {
      const dto = await this.commands.execute(
        new IssueVoucherCommand(
          String(req.retailer_id ?? req.retailerId ?? ''),
          String(req.client_id ?? req.clientId ?? ''),
          BigInt(String(req.value?.amount_minor ?? req.value?.amountMinor ?? 0)),
          String(req.value?.currency ?? 'USD'),
          Number(req.expires_at_unix ?? req.expiresAtUnix ?? 0),
          req.correlation_id ?? req.correlationId,
          req.voucher_id ?? req.voucherId ?? undefined,
          req.code ?? undefined,
        ),
      );
      return VoucherGrpcPresentationMapper.toVoucherMessage(dto);
    } catch {
      throw new RpcException({ code: status.INVALID_ARGUMENT, message: 'issue_failed' });
    }
  }

  @GrpcMethod('VoucherService', 'RedeemVoucher')
  async redeem(req: any) {
    const r = await this.commands.execute(
      new RedeemVoucherCommand(
        String(req.code),
        String(req.client_id ?? req.clientId),
        String(req.idempotency_key ?? req.idempotencyKey ?? ''),
      ),
    );
    return VoucherGrpcPresentationMapper.redeemResponse(r);
  }

  @GrpcMethod('VoucherService', 'GetVoucher')
  async get(req: { id: string }) {
    const dto = await this.queries.execute(new GetVoucherQuery(req.id));
    if (!dto) throw new RpcException({ code: status.NOT_FOUND, message: 'voucher_not_found' });
    return VoucherGrpcPresentationMapper.toVoucherMessage(dto);
  }

  @GrpcMethod('VoucherService', 'ListVouchers')
  async list(req: any) {
    const page = Number(req.page?.page ?? 0);
    const size = Number(req.page?.size ?? 20);
    const cid = req.client_id ?? req.clientId;
    const row = await this.queries.execute(new ListVouchersQuery(cid ? String(cid) : undefined, page, size));
    return VoucherGrpcPresentationMapper.voucherList(row, page, size);
  }
}
