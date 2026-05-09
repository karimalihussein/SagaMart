import { Controller, Get, Param, Req } from '@nestjs/common';
import { GrpcClients, grpcCall, grpcFromReq } from '../common/grpc-clients';
import { Roles } from '../common/jwt.guard';

@Roles('ADMIN')
@Controller('clients')
export class ClientsController {
  constructor(private readonly grpc: GrpcClients) {}

  @Get()
  list(@Req() req: any) {
    const page = Number(req.query?.page ?? 0);
    const size = Number(req.query?.size ?? 20);
    return grpcCall(this.grpc.client, 'ListClients', { page: { page, size } }, grpcFromReq(req));
  }

  @Get(':id')
  get(@Param('id') id: string, @Req() req: any) {
    return grpcCall(this.grpc.client, 'GetClient', { id }, grpcFromReq(req));
  }

  @Get(':id/transactions')
  txs(@Param('id') id: string, @Req() req: any) {
    const page = Number(req.query?.page ?? 0);
    const size = Number(req.query?.size ?? 20);
    return grpcCall(
      this.grpc.client,
      'ListTransactions',
      { client_id: id, page: { page, size } },
      grpcFromReq(req),
    );
  }
}
