import 'reflect-metadata';
import { AppModule } from './app.module';
import { bootstrapNestHttp } from '@sagamart/observability';

async function bootstrap() {
  await bootstrapNestHttp(AppModule, 3002, 'activity-log-service');
}

bootstrap();
