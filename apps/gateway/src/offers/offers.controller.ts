import { BadRequestException, Body, Controller, Delete, Get, Headers, Param, Patch, Post, Req } from '@nestjs/common';
import { GrpcClients, grpcCall, grpcFromReq } from '../common/grpc-clients';
import { Public, Roles } from '../common/jwt.guard';

@Controller('offers')
export class OffersController {
  constructor(private readonly grpc: GrpcClients) {}

  @Public()
  @Get()
  list(@Req() req: any) {
    const page = Number(req.query?.page ?? 0);
    const size = Number(req.query?.size ?? 20);
    const retailerId = req.query?.retailerId ? String(req.query.retailerId) : '';
    const payload: Record<string, unknown> = { page: { page, size } };
    if (retailerId) payload.retailer_id = retailerId;
    return grpcCall(this.grpc.offer, 'ListOffers', payload, grpcFromReq(req));
  }

  @Public()
  @Get(':id')
  get(@Param('id') id: string, @Req() req: any) {
    return grpcCall(this.grpc.offer, 'GetOffer', { id }, grpcFromReq(req));
  }

  @Roles('ADMIN')
  @Post()
  create(@Body() b: Record<string, unknown>, @Req() req: any) {
    return grpcCall(this.grpc.offer, 'CreateOffer', snakeOfferBody(b, req.correlationId), grpcFromReq(req));
  }

  @Roles('ADMIN')
  @Patch(':id')
  patch(@Param('id') id: string, @Body() b: Record<string, unknown>, @Req() req: any) {
    return grpcCall(
      this.grpc.offer,
      'UpdateOffer',
      {
        offer_id: id,
        title: String(b.title ?? ''),
        description: String(b.description ?? ''),
        correlation_id: req.correlationId,
      },
      grpcFromReq(req),
    );
  }

  @Roles('ADMIN')
  @Delete(':id')
  archive(@Param('id') id: string, @Body() b: Record<string, unknown>, @Req() req: any) {
    return grpcCall(
      this.grpc.offer,
      'ArchiveOffer',
      {
        offer_id: id,
        reason: String(b.reason ?? 'deleted'),
        correlation_id: req.correlationId,
      },
      grpcFromReq(req),
    );
  }

  @Roles('ADMIN')
  @Post(':id/codes')
  uploadCodes(@Param('id') id: string, @Body() b: { codes?: string[] }, @Req() req: any) {
    return grpcCall(
      this.grpc.offer,
      'UploadOfferCodes',
      { offer_id: id, codes: b.codes ?? [], correlation_id: req.correlationId },
      grpcFromReq(req),
    );
  }

  @Roles('ADMIN')
  @Get(':id/codes')
  offerCodes(@Param('id') id: string, @Req() req: any) {
    return grpcCall(this.grpc.offer, 'GetOfferCodes', { offer_id: id }, grpcFromReq(req));
  }

  @Roles('CLIENT')
  @Post(':id/redeem')
  async redeem(
    @Param('id') offerId: string,
    @Req() req: any,
    @Headers('idempotency-key') idemKey?: string,
  ) {
    if (!idemKey) throw new BadRequestException('Idempotency-Key header required');
    const client = await grpcCall<{ id: string }>(
      this.grpc.client,
      'GetClientByUserId',
      { userId: req.user.sub },
      grpcFromReq(req),
    );

    const raw = await grpcCall<any>(
      this.grpc.offer,
      'RedeemOffer',
      {
        offer_id: offerId,
        client_id: client.id,
        idempotency_key: idemKey,
        correlation_id: req.correlationId,
        actor_user_id: req.user.sub,
      },
      grpcFromReq(req),
    );

    const success = raw.status === 'REDEMPTION_STATUS_SUCCESS';
    return {
      success,
      offerId,
      code: raw.offer_code ?? '',
      transactionId: raw.transaction_id ?? '',
      status: success ? 'REDEEMED' : 'FAILED',
      failureReason: raw.failure_reason ?? '',
    };
  }
}

function snakeOfferBody(b: Record<string, unknown>, correlationId?: string) {
  return {
    retailer_id: b.retailer_id ?? b.retailerId ?? '',
    title: String(b.title ?? ''),
    description: String(b.description ?? ''),
    price: normalizeMoney((b.price as Record<string, unknown>) ?? b.price),
    discount: normalizeMoney((b.discount as Record<string, unknown>) ?? b.discount),
    total_codes: Number(b.total_codes ?? b.totalCodes ?? 0),
    expires_at_unix: Number(b.expires_at_unix ?? b.expiresAtUnix ?? 0),
    offer_id: b.offer_id ?? b.offerId,
    seed_codes: (b.seed_codes as string[]) ?? (b.seedCodes as string[]) ?? [],
    correlation_id: b.correlation_id ?? correlationId ?? (b as any).correlationId,
    search_hints: b.search_hints ?? (b as any).searchHints,
  };
}

function normalizeMoney(m?: Record<string, unknown>) {
  if (!m) return { amount_minor: '0', currency: 'USD' };
  return {
    amount_minor: String((m.amount_minor ?? m.amountMinor ?? 0) as string | number),
    currency: String(m.currency ?? 'USD'),
  };
}
