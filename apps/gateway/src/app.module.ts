import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { JwtModule } from '@nestjs/jwt';
import { APP_GUARD } from '@nestjs/core';

import { ObservabilityModule } from '@sagamart/observability';

import { GrpcClients } from './common/grpc-clients';
import { JwtGuard } from './common/jwt.guard';
import { RedisRateLimitMiddleware } from './common/redis-rate-limit.middleware';

import { AuthController } from './auth/auth.controller';
import { OffersController } from './offers/offers.controller';
import { HealthController } from './health.controller';
import { RetailersController } from './retailers/retailers.controller';
import { VouchersController } from './vouchers/vouchers.controller';
import { ClientsController } from './clients/clients.controller';
import { SearchProxyController } from './search/search-proxy.controller';
import { ActivitiesProxyController } from './activities/activities-proxy.controller';

@Module({
  imports: [
    ObservabilityModule.forRoot({
      serviceName: 'gateway',
      attachHttpCorrelation: true,
      enableHttpLogging: true,
    }),
    HttpModule.register({ timeout: 15_000, maxRedirects: 3 }),
    JwtModule.register({
      secret: process.env.JWT_SECRET ?? 'dev-secret',
      signOptions: { expiresIn: '1d' },
    }),
  ],
  controllers: [
    AuthController,
    OffersController,
    RetailersController,
    VouchersController,
    ClientsController,
    SearchProxyController,
    ActivitiesProxyController,
    HealthController,
  ],
  providers: [
    GrpcClients,
    RedisRateLimitMiddleware,
    { provide: APP_GUARD, useClass: JwtGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RedisRateLimitMiddleware).forRoutes('*');
  }
}
