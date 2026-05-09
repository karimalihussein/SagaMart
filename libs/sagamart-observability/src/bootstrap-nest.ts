import type { Type } from '@nestjs/common';
import type { NestApplication } from '@nestjs/core';
import { NestFactory } from '@nestjs/core';
import type { MicroserviceOptions } from '@nestjs/microservices';

import { Logger } from 'nestjs-pino';

import { attachMinimalHttpInstrumentation } from './minimal-http-instrument';

function grpcListenPort(ms: MicroserviceOptions): number {
  const url = String((ms.options as { url?: string } | undefined)?.url ?? '');
  const m = /:(\d+)\s*$/.exec(url);
  if (m) return Number(m[1]);
  return Number(process.env.GRPC_PORT ?? '50051');
}

/**
 * Common bootstrap for SagaMart GRPC microservices that also expose a tiny `:grpc+1000` HTTP probe.
 * Expects ObservabilityModule.forRoot({ attachHttpCorrelation: false }) in AppModule.imports — HTTP correlation is appended here.
 */
export async function bootstrapNestGrpcDualHttpSidecar(
  appModule: Type<unknown>,
  micro: MicroserviceOptions,
  serviceName: string,
): Promise<void> {
  const grpcPort = grpcListenPort(micro);
  const httpProbePort = grpcPort + 1000;

  const grpcApp = await NestFactory.createMicroservice(appModule, {
    ...micro,
    bufferLogs: true,
  });

  grpcApp.useLogger(grpcApp.get(Logger));
  await grpcApp.listen();

  const httpApp: NestApplication = await NestFactory.create(appModule as never, { bufferLogs: true });
  httpApp.useLogger(httpApp.get(Logger));

  attachMinimalHttpInstrumentation(httpApp, serviceName);
  await httpApp.listen(httpProbePort);

  httpApp.get(Logger).log(
    { event: 'bootstrap.grpc_http', metadata: { grpcPort, httpProbePort, serviceName } },
    `${serviceName}.listening`,
  );
}

export async function bootstrapNestHttp(appModule: Type<unknown>, port: number, serviceName: string): Promise<void> {
  const app: NestApplication = await NestFactory.create(appModule as never, { bufferLogs: true });

  app.useLogger(app.get(Logger));
  await app.listen(port);
  app.get(Logger).log({ event: 'bootstrap.http', metadata: { port, serviceName } }, `${serviceName}.listening`);
}
