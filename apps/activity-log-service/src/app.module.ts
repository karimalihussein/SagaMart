import { Module } from '@nestjs/common';
import { ObservabilityModule } from '@sagamart/observability';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LogController } from './logs/log.controller';
import { LogRepository } from './logs/log.repository';
import { ActivityConsumer } from './consumers/activity.consumer';
import { ActivityLogOrmEntity } from './logs/activity-log.orm-entity';
import { HealthController } from './health.controller';

@Module({
  imports: [
    ObservabilityModule.forRoot({
      serviceName: 'activity-log-service',
      attachHttpCorrelation: true,
      enableHttpLogging: true,
    }),
    TypeOrmModule.forRoot({
      type: 'postgres',
      url: process.env.DB_URL ?? 'postgres://sagamart:sagamart@localhost:15432/activity',
      entities: [ActivityLogOrmEntity],
      synchronize: true,
    }),
    TypeOrmModule.forFeature([ActivityLogOrmEntity]),
  ],
  controllers: [LogController, HealthController],
  providers: [LogRepository, ActivityConsumer],
})
export class AppModule {}
