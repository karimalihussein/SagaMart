import { Body, Controller, Delete, Get, Headers, Param, Patch, Post, Req } from '@nestjs/common';
import { GrpcClients, grpcCall, grpcFromReq } from '../common/grpc-clients';
import { BadRequestException } from '@nestjs/common';
import { Roles } from '../common/jwt.guard';

@Controller('vouchers')
export class VouchersController {
  constructor(private readonly grpc: GrpcClients) {}

  @Roles('ADMIN')
  @Post()
  issue(@Body() b: any, @Req() req: any) {
    return grpcCall(this.grpc.voucher, 'IssueVoucher', b, grpcFromReq(req));
  }

  @Roles('CLIENT', 'ADMIN')
  @Get()
  async mine(@Req() req: any) {
    let filter: string | undefined;
    if (req.user.role === 'ROLE_CLIENT') {
      const row = await grpcCall<{ id: string }>(
        this.grpc.client,
        'GetClientByUserId',
        { userId: req.user.sub },
        grpcFromReq(req),
      );
      filter = row.id;
    } else if (req.query?.clientId) {
      filter = String(req.query.clientId);
    }
    const page = Number(req.query?.page ?? 0);
    const size = Number(req.query?.size ?? 20);
    const payload: Record<string, unknown> = {
      page: { page, size },
    };
    if (filter !== undefined) payload.client_id = filter;
    return grpcCall(this.grpc.voucher, 'ListVouchers', payload, grpcFromReq(req));
  }

  @Roles('CLIENT')
  @Post(':id/redeem')
  async redeem(
    @Param('id') _id: string,
    @Req() req: any,
    @Body() b: { code?: string },
    @Headers('idempotency-key') idem?: string,
  ) {
    if (!idem) throw new BadRequestException('Idempotency-Key header required');
    const client = await grpcCall<{ id: string }>(
      this.grpc.client,
      'GetClientByUserId',
      { userId: req.user.sub },
      grpcFromReq(req),
    );
    if (!b.code) throw new BadRequestException('code required');
    return grpcCall(
      this.grpc.voucher,
      'RedeemVoucher',
      { code: b.code, client_id: client.id, idempotency_key: idem },
      grpcFromReq(req),
    );
  }
}
