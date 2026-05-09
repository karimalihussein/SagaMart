import { Column, Entity, PrimaryColumn } from 'typeorm';
import type { VoucherSnapshot } from '../../../domain/voucher/voucher-snapshot.interface';

@Entity({ name: 'vouchers' })
export class VoucherOrmEntity {
  @PrimaryColumn('uuid') id!: string;

  @Column({ unique: true }) code!: string;

  @Column({ type: 'jsonb' }) snapshot!: VoucherSnapshot;
}
