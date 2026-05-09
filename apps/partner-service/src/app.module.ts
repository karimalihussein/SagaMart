import { Module } from '@nestjs/common';
import { ObservabilityModule } from '@sagamart/observability';
import { PartnerGrpcController } from './grpc/partner.grpc.controller';
import { PartnerService } from './partners/partner.service';
import { WebhookDispatcher } from './webhooks/webhook.dispatcher';
import { WebhookConsumer } from './webhooks/webhook.consumer';
import { HealthController } from './health.controller';
import { PartnerBootstrapService } from './seeds/partner-bootstrap.service';

@Module({
  imports: [
    ObservabilityModule.forRoot({
      serviceName: 'partner-service',
      attachHttpCorrelation: false,
      enableHttpLogging: false,
    }),
  ],
  controllers: [PartnerGrpcController, HealthController],
  providers: [PartnerService, PartnerBootstrapService, WebhookDispatcher, WebhookConsumer],
})
export class AppModule {}
