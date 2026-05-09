import { Module } from '@nestjs/common';
import { ObservabilityModule } from '@sagamart/observability';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClientGrpcController } from './grpc/client.grpc.controller';
import { ClientService } from './clients/client.service';
import { TransactionService } from './transactions/transaction.service';
import { HealthController } from './health.controller';
import { ClientBootstrapService } from './seeds/bootstrap.service';
import { ClientOrmEntity, ClientTransactionOrmEntity } from './infrastructure/persistence/entities/client.orm-entity';

@Module({
  imports: [
    ObservabilityModule.forRoot({
      serviceName: 'client-service',
      attachHttpCorrelation: false,
      enableHttpLogging: false,
    }),
    TypeOrmModule.forRoot({
      type: 'postgres',
      url: process.env.DB_URL ?? 'postgres://sagamart:sagamart@localhost:15432/client',
      entities: [ClientOrmEntity, ClientTransactionOrmEntity],
      synchronize: true,
    }),
    TypeOrmModule.forFeature([ClientOrmEntity, ClientTransactionOrmEntity]),
  ],
  controllers: [ClientGrpcController, HealthController],
  providers: [ClientService, TransactionService, ClientBootstrapService],
})
export class AppModule {}
