import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { PartnerService } from '../partners/partner.service';

@Controller()
export class PartnerGrpcController {
  constructor(private readonly svc: PartnerService) {}

  @GrpcMethod('PartnerService', 'CreatePartner')
  create(req: any) {
    const p = this.svc.create(req.name);
    return { id: p.id, name: p.name, retailer_ids: p.retailerIds };
  }

  @GrpcMethod('PartnerService', 'GetPartner')
  get(req: any) {
    const p = this.svc.get(req.id);
    if (!p) throw new Error('not_found');
    return { id: p.id, name: p.name, retailer_ids: p.retailerIds };
  }

  @GrpcMethod('PartnerService', 'IssueApiKey')
  issue(req: any) {
    const k = this.svc.issueApiKey(req.partnerId, Number(req.rateLimitPerMinute) || 60);
    return { id: k.id, partner_id: k.partnerId, key_hash: k.raw, rate_limit_per_minute: k.rateLimit };
  }

  @GrpcMethod('PartnerService', 'RegisterWebhook')
  registerWebhook(req: any) {
    const w = this.svc.registerWebhook(req.partnerId, req.url, req.eventTypes ?? []);
    return { id: w.id, partner_id: w.partnerId, url: w.url, event_types: w.eventTypes, secret: w.secret };
  }
}
