import { Module } from '@nestjs/common';
import { OfferAppRootModule } from './offer.app.module';

@Module({
  imports: [OfferAppRootModule],
})
export class AppModule {}
