import { MiddlewareConsumer, Module, DynamicModule, Inject, NestModule } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';

import { buildLoggerParams } from './pino-factory';
import { createAlsMiddleware } from './middleware/als.middleware';
import { GrpcTraceInterceptor } from './grpc-trace.interceptor';
import { ObservabilityRuntime } from './runtime-state';

export const OBSERVABILITY_OPTS = Symbol('OBSERVABILITY_OPTS');

export type ObservabilityBootstrapOptions = {
  serviceName: string;
  enableHttpLogging?: boolean;
  /** Register ALS correlation middleware for this HTTP-capable Nest application. */
  attachHttpCorrelation?: boolean;
};

@Module({})
export class ObservabilityModule implements NestModule {
  constructor(@Inject(OBSERVABILITY_OPTS) private readonly opts: ObservabilityBootstrapOptions) {}

  configure(consumer: MiddlewareConsumer): void {
    if (this.opts.attachHttpCorrelation) {
      consumer.apply(createAlsMiddleware(this.opts.serviceName) as any).forRoutes('*');
    }
  }

  static forRoot(opts: ObservabilityBootstrapOptions): DynamicModule {
    ObservabilityRuntime.serviceName = opts.serviceName;

    const attachHttpCorrelation = opts.attachHttpCorrelation ?? false;

    const enableHttpLogging = opts.enableHttpLogging ?? false;

    return {
      module: ObservabilityModule,
      global: true,
      imports: [LoggerModule.forRoot(buildLoggerParams(opts.serviceName, enableHttpLogging))],
      exports: [LoggerModule],
      providers: [
        { provide: OBSERVABILITY_OPTS, useValue: { ...opts, attachHttpCorrelation, enableHttpLogging } },
        { provide: APP_INTERCEPTOR, useClass: GrpcTraceInterceptor },
      ],
    };
  }
}
