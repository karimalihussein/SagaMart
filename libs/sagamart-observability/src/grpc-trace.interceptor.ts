import type { NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Injectable } from '@nestjs/common';
import { Observable as RxObservable, Subscription } from 'rxjs';

import type * as grpc from '@grpc/grpc-js';
import { getTrace, runWithTrace } from './trace-context';
import type { TraceEnvelope } from './trace-context';

function firstMeta(md: grpc.Metadata | undefined, key: string): string | null {
  if (!md || typeof md.get !== 'function') return null;
  const v = md.get(key);
  if (!v?.length) return null;
  const x = v[0];
  return typeof x === 'string' ? x : x?.toString?.() ?? null;
}

/** Locates `@grpc/grpc-js` unary call-like arg so we can read `metadata`. */
function pickMetadataFromGrpcArgs(args: unknown[]): grpc.Metadata | undefined {
  for (const arg of args) {
    const a = arg as { metadata?: grpc.Metadata } | null | undefined;
    if (a && a.metadata && typeof a.metadata.get === 'function') {
      return a.metadata;
    }
  }
  return undefined;
}

function inferEntityFields(payload: any): Partial<TraceEnvelope> {
  if (!payload || typeof payload !== 'object') return {};
  const offerId = payload.offer_id ?? payload.offerId;
  const retailerId = payload.retailer_id ?? payload.retailerId;
  const clientId = payload.client_id ?? payload.clientId;
  const actor = payload.actor_user_id ?? payload.actorUserId ?? payload.user_id ?? payload.userId;
  const id = offerId ?? retailerId ?? clientId ?? payload.id;
  let entityType: string | null = null;
  if (offerId) entityType = 'offer';
  else if (retailerId) entityType = 'retailer';
  else if (clientId) entityType = 'client';

  return {
    entityId: id != null ? String(id) : null,
    entityType,
    userId: actor != null ? String(actor) : getTrace().userId,
  };
}

/**
 * Executes every gRPC RPC handler inside AsyncLocalStorage so Pino mixin fields line up across services (metadata + protobuf fallbacks).
 */
@Injectable()
export class GrpcTraceInterceptor implements NestInterceptor {
  intercept(ctx: ExecutionContext, next: CallHandler): RxObservable<unknown> {
    if (ctx.getType() !== 'rpc') {
      return next.handle();
    }

    const args = ctx.getArgs();
    const md = pickMetadataFromGrpcArgs(args as unknown[]) ?? extractMetadataFallback(args);

    let payload = ctx.switchToRpc().getData() as Record<string, unknown> | undefined;
    if ((payload === undefined || payload === null || typeof payload !== 'object') && args.length) {
      const cand = args[0] as any;
      if (cand && typeof cand === 'object') payload = cand;
    }

    const correlationFromBody =
      (payload as any)?.correlation_id ?? (payload as any)?.correlationId ?? null;
    const correlationId =
      firstMeta(md, 'x-correlation-id') ??
      (typeof correlationFromBody === 'string' ? correlationFromBody : null) ??
      getTrace().correlationId ??
      '';
    const requestId = firstMeta(md, 'x-request-id') ?? getTrace().requestId ?? '';
    const sagaId = firstMeta(md, 'x-saga-id') ?? getTrace().sagaId ?? null;

    const handler = ctx.getHandler();
    const cls = ctx.getClass();
    const grpcMethodName = `${cls.name}.${String(handler?.name ?? 'unknown')}`;
    const entityBits = inferEntityFields(payload ?? {});

    const base: Partial<TraceEnvelope> = {
      correlationId,
      requestId: requestId || null,
      sagaId,
      grpcMethod: grpcMethodName,
      rabbitRoutingKey: null,
      event: 'grpc.rpc',
      ...entityBits,
      metadata: {
        ...(typeof getTrace().metadata === 'object' && getTrace().metadata ? getTrace().metadata : {}),
        rpcPayloadKeys: payload && typeof payload === 'object' ? Object.keys(payload).slice(0, 60) : [],
      },
    };

    const obs = next.handle();

    return new RxObservable((observer) => {
      let sub!: Subscription;
      runWithTrace(base, () => {
        sub = obs.subscribe(observer);
      });
      return () => sub?.unsubscribe();
    });
  }
}

/** Some Nest/grpc-js combinations pass Metadata as a standalone positional arg. */
function extractMetadataFallback(args: unknown[]): grpc.Metadata | undefined {
  for (const arg of args) {
    const a = arg as any;
    if (a && typeof a.get === 'function' && typeof a.set === 'function') {
      return a as grpc.Metadata;
    }
  }
  return undefined;
}
