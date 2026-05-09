import 'reflect-metadata';
import * as path from 'path';
import { Transport } from '@nestjs/microservices';
import { AppModule } from './app.module';
import { bootstrapNestGrpcDualHttpSidecar } from '@sagamart/observability';

async function bootstrap() {
  const port = process.env.GRPC_PORT ?? '50052';
  const protoRoot = path.resolve(__dirname, '../proto');

  await bootstrapNestGrpcDualHttpSidecar(
    AppModule,
    {
      transport: Transport.GRPC,
      options: {
        package: 'sagamart.retailer',
        protoPath: path.join(protoRoot, 'retailer.proto'),
        url: `0.0.0.0:${port}`,
        loader: {
          keepCase: false,
          longs: String,
          enums: String,
          defaults: true,
          includeDirs: [protoRoot],
        },
      },
    },
    'retailer-service',
  );
}

bootstrap();
