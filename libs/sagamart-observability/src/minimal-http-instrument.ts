import type { INestApplication } from '@nestjs/common';
import { Logger } from 'nestjs-pino';

import { createAlsMiddleware } from './middleware/als.middleware';
import { ObservabilityRuntime } from './runtime-state';
import { getTrace } from './trace-context';

/** Optional HTTP sidecar bootstrap (GRPC services listening on GRPC_PORT + 1000 for healthchecks). */
export function attachMinimalHttpInstrumentation(app: INestApplication, serviceName: string): void {
  ObservabilityRuntime.serviceName = serviceName;
  const http = app.getHttpAdapter().getInstance();
  /** `PinoLogger` is TRANSIENT — must not use `app.get(PinoLogger)` outside request scope. `Logger` wraps it as singleton. */
  const logger = app.get(Logger);
  http.use(createAlsMiddleware(serviceName) as any);
  http.use((req: any, res: any, next: () => void) => {
    const started = Date.now();
    const path = req.originalUrl ?? req.url;
    const method = req.method;
    const shouldSample = !(path.endsWith('/health') || path === '/health');

    res.on('finish', () => {
      if (!shouldSample) return;
      const t = getTrace();
      logger.log(
        {
          event: 'http.request',
          statusCode: res.statusCode,
          durationMs: Date.now() - started,
          metadata: { path, method },
          correlationId: t.correlationId,
          requestId: t.requestId,
          sagaId: t.sagaId,
          userId: t.userId,
        },
        `${method} ${path}`,
      );
    });
    next();
  });
}
