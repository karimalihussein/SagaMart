import { Module } from '@nestjs/common';
import { VoucherApplicationModule } from './voucher.app.module';

@Module({
  imports: [VoucherApplicationModule],
})
export class AppModule {}
