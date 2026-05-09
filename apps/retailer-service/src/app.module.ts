import { Module } from '@nestjs/common';
import { ObservabilityModule } from '@sagamart/observability';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RetailerGrpcController } from './grpc/retailer.grpc.controller';
import { RetailerService } from './retailers/retailer.service';
import { HealthController } from './health.controller';
import { RetailEventPublisher } from './messaging/retail-event.publisher';
import { RetailerBootstrapService } from './seeds/bootstrap.service';
import { RetailerOrmEntity, RetailerLocationOrmEntity } from './infrastructure/persistence/entities/retailer.orm-entity';

@Module({
  imports: [
    ObservabilityModule.forRoot({
      serviceName: 'retailer-service',
      attachHttpCorrelation: false,
      enableHttpLogging: false,
    }),
    TypeOrmModule.forRoot({
      type: 'postgres',
      url: process.env.DB_URL ?? 'postgres://sagamart:sagamart@localhost:15432/retailer',
      entities: [RetailerOrmEntity, RetailerLocationOrmEntity],
      synchronize: true,
    }),
    TypeOrmModule.forFeature([RetailerOrmEntity, RetailerLocationOrmEntity]),
  ],
  controllers: [RetailerGrpcController, HealthController],
  providers: [RetailEventPublisher, RetailerService, RetailerBootstrapService],
})
export class AppModule {}
