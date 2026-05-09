import 'reflect-metadata';
import * as path from 'path';
import { Transport } from '@nestjs/microservices';
import { AppModule } from './app.module';
import { bootstrapNestGrpcDualHttpSidecar } from '@sagamart/observability';

async function bootstrap() {
  const port = process.env.GRPC_PORT ?? '50051';
  const protoRoot = path.resolve(__dirname, '../proto');

  await bootstrapNestGrpcDualHttpSidecar(
    AppModule,
    {
      transport: Transport.GRPC,
      options: {
        package: 'sagamart.auth',
        protoPath: path.join(protoRoot, 'auth.proto'),
        url: `0.0.0.0:${port}`,
        loader: {
          keepCase: true,
          longs: String,
          enums: String,
          defaults: true,
          includeDirs: [protoRoot],
        },
      },
    },
    'auth-service',
  );
}

bootstrap();
