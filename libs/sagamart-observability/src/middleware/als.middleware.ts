import { v4 as uuid } from 'uuid';
import type { IncomingMessage } from 'http';

import { getTrace, mergeTrace, runWithTrace } from '../trace-context';
import { ObservabilityRuntime } from '../runtime-state';

function header(req: IncomingMessage & any, key: string): string | undefined {
  const v = req.headers?.[key] ?? req.headers?.[key.toLowerCase()];
  if (!v) return undefined;
  if (Array.isArray(v)) return v[0]?.toString();
  return typeof v === 'string' ? v : v?.toString();
}

/**
 * Registers AsyncLocalStorage for HTTP — must precede NestJS‑Pino's HTTP middleware in the MiddlewareConsumer chain (import AlsTraceNestModule before LoggerModule).
 */
export function createAlsMiddleware(serviceName: string) {
  ObservabilityRuntime.serviceName = serviceName;
  return (req: IncomingMessage & any, res: any, next: (err?: any) => void) => {
    const correlationId =
      header(req, 'x-correlation-id') ?? header(req, 'x-request-id-correlation') ?? uuid();
    const requestId =
      header(req, 'x-request-id') ?? header(req, 'traceparent-request-id-noop') ?? uuid();

    if (typeof res?.setHeader === 'function') {
      res.setHeader('x-correlation-id', correlationId);
      res.setHeader('x-request-id', requestId);
    }

    const userIdGuess =
      typeof req.user?.sub === 'string' || typeof req.user?.sub === 'number'
        ? String(req.user.sub)
        : (getTrace().userId ?? null);

    req.correlationId = correlationId;
    req.requestId = requestId;

    runWithTrace(
      {
        correlationId,
        requestId,
        userId: userIdGuess,
        grpcMethod: null,
        rabbitRoutingKey: null,
        metadata: {
          path: ((req.originalUrl ?? req.url) as string) ?? '',
          method: (req.method as string) ?? '',
        },
      },
      () => {
        mergeTrace({ sagaId: null, event: null, entityType: null, entityId: null });
        next();
      },
    );
  };
}
