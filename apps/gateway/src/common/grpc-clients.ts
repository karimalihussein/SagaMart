import { Injectable, OnModuleInit } from '@nestjs/common';
import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import * as path from 'path';

/**
 * One adapter that lazily wires every gRPC client the gateway needs.
 * Correlation-aware `grpcCall` injects metadata so downstream polyglot services share trace context.
 *
 * WHY metadata AND JSON fields? Rabbit outbox relays read DB `correlationId` columns; synchronous gRPC still needs
 * a parallel plane for infra that never touches JSON bodies (tracing middleware in Go/Java services).
 *
 * References: https://grpc.io/docs/guides/metadata/ · https://docs.nestjs.com/microservices/grpc
 */
@Injectable()
export class GrpcClients implements OnModuleInit {
  auth!: any;
  retailer!: any;
  offer!: any;
  voucher!: any;
  client!: any;
  partner!: any;

  onModuleInit() {
    const dir = path.resolve(__dirname, '../../proto');
    const load = (file: string) =>
      grpc.loadPackageDefinition(
        protoLoader.loadSync(path.join(dir, file), {
          keepCase: false,
          longs: String,
          enums: String,
          defaults: true,
          includeDirs: [dir],
        }),
      );

    const a: any = load('auth.proto');
    const r: any = load('retailer.proto');
    const o: any = load('offer.proto');
    const v: any = load('voucher.proto');
    const c: any = load('client.proto');
    const p: any = load('partner.proto');

    const insec = grpc.credentials.createInsecure();
    this.auth = new a.sagamart.auth.AuthService(process.env.AUTH_GRPC_URL!, insec);
    this.retailer = new r.sagamart.retailer.RetailerService(process.env.RETAILER_GRPC_URL!, insec);
    this.offer = new o.sagamart.offer.OfferService(process.env.OFFER_GRPC_URL!, insec);
    this.voucher = new v.sagamart.voucher.VoucherService(process.env.VOUCHER_GRPC_URL!, insec);
    this.client = new c.sagamart.client.ClientService(process.env.CLIENT_GRPC_URL!, insec);
    this.partner = new p.sagamart.partner.PartnerService(process.env.PARTNER_GRPC_URL!, insec);
  }
}

/** @deprecated Prefer `grpcCall` — forwards correlation IDs through `x-correlation-id` metadata when provided. */
export function call<T = any>(stub: any, method: string, payload: any, correlationId?: string): Promise<T> {
  return grpcCall<T>(stub, method, payload, correlationId);
}

/** Pass a string for correlation-only calls, or an object mirroring ALS / HTTP identifiers. */
export type GrpcCallContext =
  | string
  | { correlationId?: string; requestId?: string; sagaId?: string; userActorId?: string };

export function grpcFromReq(req?: { correlationId?: string; requestId?: string }): GrpcCallContext | undefined {
  if (!req) return undefined;
  return { correlationId: req.correlationId, requestId: req.requestId };
}

export function grpcCall<T = unknown>(
  stub: Record<string, any>,
  rpcName: string,
  payload: Record<string, unknown>,
  correlationOrCtx?: GrpcCallContext,
): Promise<T> {
  const md = new grpc.Metadata();
  let correlationId: string | undefined;
  let requestId: string | undefined;
  let sagaId: string | undefined;
  if (typeof correlationOrCtx === 'string') {
    correlationId = correlationOrCtx;
  } else if (correlationOrCtx && typeof correlationOrCtx === 'object') {
    correlationId = correlationOrCtx.correlationId ?? undefined;
    requestId = correlationOrCtx.requestId ?? undefined;
    sagaId = correlationOrCtx.sagaId ?? undefined;
  }
  if (correlationId) md.set('x-correlation-id', correlationId);
  if (requestId) md.set('x-request-id', requestId);
  if (sagaId) md.set('x-saga-id', sagaId);
  const camel = rpcName.charAt(0).toLowerCase() + rpcName.slice(1);
  const fn: Function | undefined =
    typeof stub[rpcName] === 'function' ? stub[rpcName] : typeof stub[camel] === 'function' ? stub[camel] : undefined;
  if (!fn) return Promise.reject(new Error(`grpc method missing: ${rpcName}`));
  return new Promise((resolve, reject) =>
    fn.call(stub, payload, md, (err: Error | null, res: T) => (err ? reject(err) : resolve(res))),
  );
}
