import { Controller } from '@nestjs/common';
import { GrpcMethod, RpcException } from '@nestjs/microservices';
import { status } from '@grpc/grpc-js';
import { RetailerLocation, RetailerService } from '../retailers/retailer.service';

@Controller()
export class RetailerGrpcController {
  constructor(private readonly svc: RetailerService) {}

  @GrpcMethod('RetailerService', 'CreateRetailer')
  async create(req: any) {
    const r = await this.svc.create({
      retailerId: req.retailerId ?? req.retailer_id ?? undefined,
      name: req.name ?? req.Name,
      businessPartnerId: req.businessPartnerId ?? req.business_partner_id,
      categoryIds: req.categoryIds ?? req.category_ids ?? [],
      tagIds: req.tagIds ?? req.tag_ids ?? [],
    });
    return this.toProto(r);
  }

  @GrpcMethod('RetailerService', 'UpdateRetailer')
  async update(req: any) {
    try {
      const r = await this.svc.update({
        id: req.id,
        name: req.name ?? undefined,
        categoryIds: req.categoryIds ?? req.category_ids ?? undefined,
        tagIds: req.tagIds ?? req.tag_ids ?? undefined,
      });
      return this.toProto(r);
    } catch {
      throw new RpcException({ code: status.NOT_FOUND, message: 'retailer_not_found' });
    }
  }

  @GrpcMethod('RetailerService', 'DeleteRetailer')
  async delete(req: any) {
    const ok = await this.svc.delete(req.id);
    if (!ok) throw new RpcException({ code: status.NOT_FOUND, message: 'retailer_not_found' });
    return {};
  }

  @GrpcMethod('RetailerService', 'GetRetailer')
  async get(req: any) {
    try {
      return this.toProto(await this.svc.get(req.id));
    } catch {
      throw new RpcException({ code: status.NOT_FOUND, message: 'retailer_not_found' });
    }
  }

  @GrpcMethod('RetailerService', 'ListRetailers')
  async list(req: any) {
    const page = Number(req.page?.page ?? 0);
    const size = Number(req.page?.size ?? 20);
    const r = await this.svc.list(page, size);
    return {
      items: r.items.map(x => this.toProto(x)),
      meta: { page, size, total: Number(r.total) },
    };
  }

  @GrpcMethod('RetailerService', 'AddLocation')
  async addLocation(req: any) {
    try {
      const l = await this.svc.addLocation(req.retailerId ?? req.retailer_id, {
        address: req.address,
        city: req.city ?? req.City ?? '',
        countryCode: req.countryCode ?? req.country_code ?? '',
        lat: Number(req.lat ?? req.Lat ?? 0),
        lng: Number(req.lng ?? req.Lng ?? 0),
      });
      return {
        id: l.id,
        retailer_id: l.retailerId,
        address: l.address,
        city: l.city,
        country_code: l.countryCode,
        lat: l.lat,
        lng: l.lng,
      };
    } catch {
      throw new RpcException({ code: status.NOT_FOUND, message: 'retailer_not_found' });
    }
  }

  private toProto(r: import('../retailers/retailer.service').Retailer) {
    return {
      id: r.id,
      name: r.name,
      business_partner_id: r.businessPartnerId,
      category_ids: r.categoryIds,
      tag_ids: r.tagIds,
      locations: (r.locations as RetailerLocation[]).map(l => ({
        id: l.id,
        retailer_id: r.id,
        address: l.address,
        city: l.city,
        country_code: l.countryCode,
        lat: l.lat,
        lng: l.lng,
      })),
    };
  }
}
