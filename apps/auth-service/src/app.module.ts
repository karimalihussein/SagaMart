import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ObservabilityModule } from '@sagamart/observability';
import { AuthGrpcController } from './auth/auth.grpc.controller';
import { AuthService } from './auth/auth.service';
import { UserRepository } from './users/user.repository';
import { HealthController } from './health.controller';

import { AuthBootstrapService } from './seeds/bootstrap.service';

@Module({
  imports: [
    ObservabilityModule.forRoot({
      serviceName: 'auth-service',
      attachHttpCorrelation: false,
      enableHttpLogging: false,
    }),
    JwtModule.register({
      secret: process.env.JWT_SECRET ?? 'dev-secret',
      signOptions: { expiresIn: '1d' },
    }),
  ],
  controllers: [AuthGrpcController, HealthController],
  providers: [AuthService, UserRepository, AuthBootstrapService],
})
export class AppModule {}
