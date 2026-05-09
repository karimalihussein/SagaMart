import { Injectable } from '@nestjs/common';
import { v4 as uuid } from 'uuid';
import { VoucherCodeGeneratorPort } from '../../application/ports/voucher-code-generator.port';

@Injectable()
export class RandomVoucherCodeGenerator implements VoucherCodeGeneratorPort {
  next(): string {
    return uuid().replace(/-/g, '').slice(0, 12).toUpperCase();
  }
}
