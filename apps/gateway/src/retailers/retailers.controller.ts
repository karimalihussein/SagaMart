import { Body, Controller, Delete, Get, Param, Patch, Post, Req } from '@nestjs/common';
import { GrpcClients, grpcCall, grpcFromReq } from '../common/grpc-clients';
import { Roles } from '../common/jwt.guard';

/** Retailers stay behind ADMIN writes — catastrophic catalog corruption is an ops pager event, not client UX. */
@Roles('ADMIN')
@Controller('retailers')
export class RetailersController {
  constructor(private readonly grpc: GrpcClients) {}

  @Post()
  create(@Body() b: any, @Req() req: any) {
    return grpcCall(this.grpc.retailer, 'CreateRetailer', b, grpcFromReq(req));
  }

  @Get()
  list(@Req() req: any) {
    const page = Number(req.query?.page ?? 0);
    const size = Number(req.query?.size ?? 20);
    return grpcCall(this.grpc.retailer, 'ListRetailers', { page: { page, size } }, grpcFromReq(req));
  }

  @Get(':id')
  get(@Param('id') id: string, @Req() req: any) {
    return grpcCall(this.grpc.retailer, 'GetRetailer', { id }, grpcFromReq(req));
  }

  @Patch(':id')
  patch(@Param('id') id: string, @Body() b: any, @Req() req: any) {
    return grpcCall(this.grpc.retailer, 'UpdateRetailer', { id, ...b }, grpcFromReq(req));
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: any) {
    return grpcCall(this.grpc.retailer, 'DeleteRetailer', { id }, grpcFromReq(req));
  }

  @Post(':id/locations')
  addLocation(@Param('id') id: string, @Body() b: any, @Req() req: any) {
    return grpcCall(this.grpc.retailer, 'AddLocation', { retailer_id: id, ...b }, grpcFromReq(req));
  }
}
