import type { Params } from 'nestjs-pino';
import { getTrace } from './trace-context';

const levelNumToLabel: Record<number, string> = {
  10: 'trace',
  20: 'debug',
  30: 'info',
  40: 'warn',
  50: 'error',
  60: 'fatal',
};

function levelLabel(n: number): string {
  return levelNumToLabel[n] ?? 'info';
}

export function buildLoggerParams(serviceName: string, enableHttpAccess: boolean): Params {
  const level = process.env.LOG_LEVEL ?? 'info';
  const env = process.env.NODE_ENV ?? 'development';

  const mixin = () => {
    const t = getTrace();
    return {
      service: serviceName,
      environment: env,
      correlationId: t.correlationId,
      requestId: t.requestId,
      sagaId: t.sagaId,
      event: t.event,
      userId: t.userId,
      entityId: t.entityId,
      entityType: t.entityType,
      grpcMethod: t.grpcMethod,
      rabbitRoutingKey: t.rabbitRoutingKey,
      metadata: Object.keys(t.metadata ?? {}).length ? { ...t.metadata } : {},
    };
  };

  const formatters = {
    level(label: string, n: number) {
      return { level: levelLabel(n) };
    },
    log(obj: Record<string, unknown>) {
      const time = obj.time as number | undefined;
      if (typeof time === 'number') {
        obj.timestamp = new Date(time).toISOString();
      }
      if (obj.msg != null && obj.message == null) {
        obj.message = typeof obj.msg === 'string' ? obj.msg : JSON.stringify(obj.msg);
      }
      if ('msg' in obj) delete obj.msg;
      delete obj.pid;
      delete obj.hostname;
      return obj;
    },
  };

  const pretty =
    process.env.PINO_TRANSPORT === 'pretty'
      ? {
          transport: {
            target: 'pino-pretty',
            options: { singleLine: true },
          },
        }
      : {};

  const httpOpts =
    enableHttpAccess === true
      ? {
          quietReqLogger: true,
          customProps(req: Record<string, any>) {
            return {
              event: 'http.request',
              userId:
                typeof req?.user?.sub === 'string' || typeof req?.user?.sub === 'number'
                  ? String(req.user.sub)
                  : getTrace().userId,
              metadata: {
                path: req.originalUrl ?? req.url,
                method: req.method,
              },
            };
          },
        }
      : {};

  const base: NonNullable<Params['pinoHttp']> & object = {
    level: level as 'trace' | 'debug' | 'info' | 'warn' | 'error' | 'fatal',
    mixin,
    formatters,
    ...pretty,
    autoLogging: enableHttpAccess
      ? {
          ignore: (req) =>
            !!(req.url && typeof req.url === 'string' && (req.url === '/health' || req.url.endsWith('/health'))),
        }
      : false,
    serializers: {
      req: () => undefined,
      res: () => undefined,
    },
    ...httpOpts,
  };

  return {
    pinoHttp: base,
  };
}
