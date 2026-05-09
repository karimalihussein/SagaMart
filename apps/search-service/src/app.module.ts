import { Module } from '@nestjs/common';
import { ObservabilityModule } from '@sagamart/observability';
import { SearchController } from './search/search.controller';
import { ElasticIndexer } from './indexers/elastic.indexer';
import { EventConsumer } from './consumers/event.consumer';
import { HealthController } from './health.controller';

@Module({
  imports: [
    ObservabilityModule.forRoot({
      serviceName: 'search-service',
      attachHttpCorrelation: true,
      enableHttpLogging: true,
    }),
  ],
  controllers: [SearchController, HealthController],
  providers: [ElasticIndexer, EventConsumer],
})
export class AppModule {}
