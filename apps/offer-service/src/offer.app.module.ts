import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ObservabilityModule } from '@sagamart/observability';
import { OfferOrmEntity } from './infrastructure/persistence/entities/offer.orm-entity';
import { OfferCodeOrmEntity } from './infrastructure/persistence/entities/offer-code.orm-entity';
import { RedemptionOrmEntity } from './infrastructure/persistence/entities/redemption.orm-entity';
import { OutboxOrmEntity } from './infrastructure/persistence/entities/outbox.orm-entity';

import { CreateOfferHandler } from './application/handlers/create-offer.handler';
import { DeleteOfferHandler } from './application/handlers/delete-offer.handler';
import { ReleaseOfferCodeHandler } from './application/handlers/release-code.handler';
import { RedeemOfferHandler } from './application/handlers/redeem-offer.handler';
import { ReserveOfferCodeHandler } from './application/handlers/reserve-code.handler';
import { UpdateOfferHandler } from './application/handlers/update-offer.handler';
import { UploadOfferCodesHandler } from './application/handlers/upload-offer-codes.handler';
import { GetOfferCodesHandler } from './application/handlers/get-offer-codes.handler';
import { GetOfferHandler } from './application/handlers/get-offer.handler';
import { ListOffersHandler } from './application/handlers/list-offers.handler';
import { SearchOffersHandler } from './application/handlers/search-offers.handler';

import { RedemptionOrchestrator } from './application/orchestrators/redemption.orchestrator';
import { RedeemOfferSaga } from './application/sagas/redeem-offer.saga';

import { CLOCK_PORT } from './application/ports/clock.port';
import { CODE_GENERATOR_PORT } from './application/ports/code-generator.port';
import { CLIENT_SERVICE_PORT } from './application/ports/client-service.port';
import { IDEMPOTENCY_STORE_PORT } from './application/ports/idempotency-store.port';
import { OFFER_REPOSITORY } from './domain/offer/offer.repository';
import { REDEMPTION_REPOSITORY } from './domain/redemption/redemption.repository';

import { TypeOrmOfferRepository } from './infrastructure/repositories/typeorm-offer.repository';
import { TypeOrmRedemptionRepository } from './infrastructure/repositories/typeorm-redemption.repository';
import { OfferCodesPoolService } from './infrastructure/persistence/offer-codes-pool.service';

import { RabbitMqEventPublisher } from './infrastructure/messaging/rabbitmq.publisher';
import { OutboxRelayService } from './infrastructure/messaging/outbox/outbox-relay.service';
import { EVENT_PUBLISHER_PORT } from './application/ports/event-publisher.port';
import { SystemClock } from './infrastructure/adapters/system-clock.adapter';
import { AlphanumericCodeGenerator } from './infrastructure/adapters/offer-code-generator.adapter';
import { RedisBackedIdempotencyStore } from './infrastructure/cache/redis-idempotency.store';
import { ClientServiceGrpcAdapter } from './infrastructure/grpc/client-service.grpc.adapter';

import { OfferGrpcController } from './presentation/grpc/offer.grpc.controller';
import { HealthController } from './presentation/health/health.controller';
import { OfferBootstrapService } from './seeds/bootstrap.service';

const CommandHandlers = [
  CreateOfferHandler,
  DeleteOfferHandler,
  ReleaseOfferCodeHandler,
  RedeemOfferHandler,
  ReserveOfferCodeHandler,
  UpdateOfferHandler,
  UploadOfferCodesHandler,
];

const QueryHandlers = [
  GetOfferHandler,
  ListOffersHandler,
  SearchOffersHandler,
  GetOfferCodesHandler,
];

@Module({
  imports: [
    ObservabilityModule.forRoot({
      serviceName: 'offer-service',
      attachHttpCorrelation: false,
      enableHttpLogging: false,
    }),
    CqrsModule,
    TypeOrmModule.forRoot({
      type: 'postgres',
      url: process.env.DB_URL ?? 'postgres://sagamart:sagamart@localhost:15432/offer',
      entities: [OfferOrmEntity, OfferCodeOrmEntity, RedemptionOrmEntity, OutboxOrmEntity],
      synchronize: true,
    }),
    TypeOrmModule.forFeature([OfferOrmEntity, OfferCodeOrmEntity, RedemptionOrmEntity, OutboxOrmEntity]),
  ],
  controllers: [OfferGrpcController, HealthController],
  providers: [
    ...CommandHandlers,
    ...QueryHandlers,
    RedemptionOrchestrator,
    RedeemOfferSaga,
    OfferBootstrapService,
    TypeOrmOfferRepository,
    OfferCodesPoolService,
    { provide: OFFER_REPOSITORY, useExisting: TypeOrmOfferRepository },
    TypeOrmRedemptionRepository,
    { provide: REDEMPTION_REPOSITORY, useExisting: TypeOrmRedemptionRepository },
    RabbitMqEventPublisher,
    { provide: EVENT_PUBLISHER_PORT, useExisting: RabbitMqEventPublisher },
    OutboxRelayService,
    SystemClock,
    { provide: CLOCK_PORT, useExisting: SystemClock },
    AlphanumericCodeGenerator,
    { provide: CODE_GENERATOR_PORT, useExisting: AlphanumericCodeGenerator },
    RedisBackedIdempotencyStore,
    { provide: IDEMPOTENCY_STORE_PORT, useExisting: RedisBackedIdempotencyStore },
    ClientServiceGrpcAdapter,
    { provide: CLIENT_SERVICE_PORT, useExisting: ClientServiceGrpcAdapter },
  ],
})
export class OfferAppRootModule {}
