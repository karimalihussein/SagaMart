import { Module } from '@nestjs/common';
import { ObservabilityModule } from '@sagamart/observability';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';

import { IssueVoucherHandler } from './application/handlers/issue-voucher.handler';
import { RedeemVoucherHandler } from './application/handlers/redeem-voucher.handler';
import { GetVoucherHandler } from './application/handlers/get-voucher.handler';
import { ListVouchersHandler } from './application/handlers/list-vouchers.handler';
import { VoucherRedemptionOrchestrator } from './application/orchestrators/voucher-redemption.orchestrator';

import { CLOCK_PORT } from './application/ports/clock.port';
import { VOUCHER_CODE_GENERATOR_PORT } from './application/ports/voucher-code-generator.port';
import { IDEMPOTENCY_STORE_PORT } from './application/ports/idempotency-store.port';
import { EVENT_PUBLISHER_PORT } from './application/ports/event-publisher.port';

import { TypeOrmVoucherRepository } from './infrastructure/repositories/typeorm-voucher.repository';
import { VOUCHER_REPOSITORY } from './domain/voucher/voucher.repository';

import { VoucherOrmEntity } from './infrastructure/persistence/entities/voucher.orm-entity';
import { OutboxOrmEntity } from './infrastructure/persistence/entities/outbox.orm-entity';
import { RabbitMqEventPublisher } from './infrastructure/messaging/rabbitmq.publisher';
import { OutboxRelayService } from './infrastructure/messaging/outbox/outbox-relay.service';

import { SystemClock } from './infrastructure/adapters/system-clock.adapter';
import { RandomVoucherCodeGenerator } from './infrastructure/adapters/voucher-code-generator.adapter';
import { InMemoryIdempotencyStore } from './infrastructure/cache/in-memory-idempotency.store';

import { VoucherGrpcController } from './presentation/grpc/voucher.grpc.controller';
import { HealthController } from './presentation/health/health.controller';
import { VoucherBootstrapService } from './seeds/bootstrap.service';

@Module({
  imports: [
    ObservabilityModule.forRoot({
      serviceName: 'voucher-service',
      attachHttpCorrelation: false,
      enableHttpLogging: false,
    }),
    CqrsModule,
    TypeOrmModule.forRoot({
      type: 'postgres',
      url: process.env.DB_URL ?? 'postgres://sagamart:sagamart@localhost:15432/voucher',
      entities: [VoucherOrmEntity, OutboxOrmEntity],
      synchronize: true,
    }),
    TypeOrmModule.forFeature([VoucherOrmEntity, OutboxOrmEntity]),
  ],
  controllers: [VoucherGrpcController, HealthController],
  providers: [
    IssueVoucherHandler,
    RedeemVoucherHandler,
    GetVoucherHandler,
    ListVouchersHandler,
    VoucherRedemptionOrchestrator,
    TypeOrmVoucherRepository,
    { provide: VOUCHER_REPOSITORY, useExisting: TypeOrmVoucherRepository },
    RabbitMqEventPublisher,
    { provide: EVENT_PUBLISHER_PORT, useExisting: RabbitMqEventPublisher },
    OutboxRelayService,
    SystemClock,
    { provide: CLOCK_PORT, useExisting: SystemClock },
    RandomVoucherCodeGenerator,
    { provide: VOUCHER_CODE_GENERATOR_PORT, useExisting: RandomVoucherCodeGenerator },
    InMemoryIdempotencyStore,
    { provide: IDEMPOTENCY_STORE_PORT, useExisting: InMemoryIdempotencyStore },
    VoucherBootstrapService,
  ],
})
export class VoucherApplicationModule {}
