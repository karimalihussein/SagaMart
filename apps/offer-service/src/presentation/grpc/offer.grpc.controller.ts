import { Controller } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { RpcException, GrpcMethod } from '@nestjs/microservices';
import { status } from '@grpc/grpc-js';
import { CreateOfferCommand } from '../../application/commands/create-offer/create-offer.command';
import { RedeemOfferCommand } from '../../application/commands/redeem-offer/redeem-offer.command';
import { DeleteOfferCommand } from '../../application/commands/delete-offer/delete-offer.command';
import { UploadOfferCodesCommand } from '../../application/commands/upload-offer-codes/upload-offer-codes.command';
import { UpdateOfferCommand } from '../../application/commands/update-offer/update-offer.command';
import { GetOfferQuery } from '../../application/queries/get-offer/get-offer.query';
import { ListOffersQuery } from '../../application/queries/list-offers/list-offers.query';
import { GetOfferCodesQuery } from '../../application/queries/get-offer-codes/get-offer-codes.query';
import type { OfferCodeRow } from '../../application/handlers/get-offer-codes.handler';
import { OfferGrpcPresentationMapper } from './offer.grpc.mapper';

function codeStatus(s: string) {
  return (s ?? '').toUpperCase();
}

@Controller()
export class OfferGrpcController {
  constructor(
    private readonly commands: CommandBus,
    private readonly queries: QueryBus,
  ) {}

  @GrpcMethod('OfferService', 'CreateOffer')
  async createOffer(req: any) {
    try {
      const currency =
        req.price?.currency ??
        req.discount?.currency ??
        req.currency ??
        'USD';
      const sh = req.search_hints ?? req.searchHints;
      const searchHints =
        sh &&
        ({
          retailerName: String(sh.retailer_name ?? sh.retailerName ?? ''),
          categoryNames: (sh.category_names ?? sh.categoryNames ?? []).map(String),
          tagNames: (sh.tag_names ?? sh.tagNames ?? []).map(String),
        } as const);

      const dto = await this.commands.execute(
        new CreateOfferCommand(
          req.retailer_id ?? req.retailerId,
          req.title,
          req.description ?? '',
          BigInt(String(req.price?.amount_minor ?? req.price?.amountMinor ?? 0)),
          BigInt(String(req.discount?.amount_minor ?? req.discount?.amountMinor ?? 0)),
          currency,
          Number(req.total_codes ?? req.totalCodes),
          Number(req.expires_at_unix ?? req.expiresAtUnix),
          req.offer_id ?? req.offerId,
          (req.seed_codes ?? req.seedCodes)?.map?.((x: any) => String(x)),
          req.correlation_id ?? req.correlationId,
          searchHints
            ? {
                retailerName: searchHints.retailerName,
                categoryNames: [...searchHints.categoryNames],
                tagNames: [...searchHints.tagNames],
              }
            : undefined,
        ),
      );
      return OfferGrpcPresentationMapper.offer(dto);
    } catch (e) {
      if (e instanceof RpcException) throw e;
      const msg = e instanceof Error ? e.message : 'create_offer_failed';
      throw new RpcException({ code: status.INVALID_ARGUMENT, message: msg });
    }
  }

  @GrpcMethod('OfferService', 'UpdateOffer')
  async updateOffer(req: any) {
    await this.commands.execute(
      new UpdateOfferCommand(
        req.offer_id ?? req.offerId,
        req.title,
        req.description,
        req.correlation_id ?? req.correlationId,
      ),
    );
    const dto = await this.queries.execute(new GetOfferQuery(req.offer_id ?? req.offerId));
    if (!dto) throw new RpcException({ code: status.NOT_FOUND, message: 'offer_not_found' });
    return OfferGrpcPresentationMapper.offer(dto);
  }

  @GrpcMethod('OfferService', 'ArchiveOffer')
  async archiveOffer(req: any) {
    await this.commands.execute(
      new DeleteOfferCommand(
        req.offer_id ?? req.offerId,
        req.reason ?? 'archived',
        req.correlation_id ?? req.correlationId,
      ),
    );
    return {};
  }

  @GrpcMethod('OfferService', 'UploadOfferCodes')
  async uploadCodes(req: any) {
    const codes = (req.codes ?? []).map((x: any) => String(x));
    await this.commands.execute(
      new UploadOfferCodesCommand(
        req.offer_id ?? req.offerId,
        codes,
        req.correlation_id ?? req.correlationId,
      ),
    );
    const dto = await this.queries.execute(new GetOfferQuery(req.offer_id ?? req.offerId));
    if (!dto) throw new RpcException({ code: status.NOT_FOUND, message: 'offer_not_found' });
    return OfferGrpcPresentationMapper.offer(dto);
  }

  @GrpcMethod('OfferService', 'GetOfferCodes')
  async getOfferCodes(req: any) {
    const rows = await this.queries.execute(new GetOfferCodesQuery(req.offer_id ?? req.offerId));
    return {
      codes: rows.map((r: OfferCodeRow) => ({
        code: r.code,
        status: codeStatus(r.status),
      })),
    };
  }

  @GrpcMethod('OfferService', 'GetOffer')
  async getOffer(req: any) {
    const id = req.id ?? req.offer_id ?? req.offerId;
    const dto = await this.queries.execute(new GetOfferQuery(id));
    if (!dto) {
      throw new RpcException({ code: status.NOT_FOUND, message: 'offer_not_found' });
    }
    return OfferGrpcPresentationMapper.offer(dto);
  }

  @GrpcMethod('OfferService', 'ListOffers')
  async listOffers(req: any) {
    const page = Number(req.page?.page ?? 0);
    const size = Number(req.page?.size ?? 20);
    const retailerFilter = req.retailer_id ?? req.retailerId;
    const row = await this.queries.execute(
      new ListOffersQuery(retailerFilter ? String(retailerFilter) : undefined, page, size),
    );
    return OfferGrpcPresentationMapper.offerList(row, page, size);
  }

  @GrpcMethod('OfferService', 'RedeemOffer')
  async redeemOffer(req: any) {
    const res = await this.commands.execute(
      new RedeemOfferCommand(
        req.offer_id ?? req.offerId,
        req.client_id ?? req.clientId,
        req.idempotency_key ?? req.idempotencyKey,
        req.correlation_id ?? req.correlationId ?? '',
        req.actor_user_id ?? req.actorUserId,
      ),
    );
    return OfferGrpcPresentationMapper.redemption(res);
  }
}
