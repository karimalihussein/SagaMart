import 'reflect-metadata';
import * as path from 'path';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { Logger } from 'nestjs-pino';
import { attachMinimalHttpInstrumentation } from '@sagamart/observability';
import { AppModule } from './app.module';

async function bootstrap() {
  const port = process.env.GRPC_PORT ?? '50053';
  const protoRoot = path.resolve(__dirname, '../proto');

  const grpcApp = await NestFactory.createMicroservice<MicroserviceOptions>(AppModule, {
    transport: Transport.GRPC,
    options: {
      package: 'sagamart.offer',
      protoPath: path.join(protoRoot, 'offer.proto'),
      url: `0.0.0.0:${port}`,
      loader: {
        keepCase: false,
        longs: String,
        enums: String,
        defaults: true,
        includeDirs: [protoRoot],
      },
    },
    bufferLogs: true,
  });
  grpcApp.useLogger(grpcApp.get(Logger));
  await grpcApp.listen();

  const httpApp = await NestFactory.create(AppModule, { bufferLogs: true });
  httpApp.useLogger(httpApp.get(Logger));
  attachMinimalHttpInstrumentation(httpApp, 'offer-service');
  await httpApp.listen(Number(port) + 1000);
  httpApp.get(Logger).log(
    { event: 'bootstrap.http', metadata: { grpcPort: port, httpPort: Number(port) + 1000 } },
    'offer-service.sidecar',
  );
}

bootstrap();
