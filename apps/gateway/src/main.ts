import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));

  app.setGlobalPrefix('api/v1');

  await app.listen(Number(process.env.PORT ?? 3000));
  app.get(Logger).log(
    { event: 'bootstrap.gateway', metadata: { bindPort: Number(process.env.PORT ?? 3000), globalPrefix: '/api/v1' } },
    'gateway.listening',
  );
}

bootstrap();
