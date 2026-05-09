import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import type { RedemptionSnapshot } from '../../../domain/redemption/entities/redemption.entity';

@Entity({ name: 'offer_redemptions' })
@Index(['idempotencyKey'], { unique: true })
export class RedemptionOrmEntity {
  @PrimaryColumn('uuid') id!: string;

  @Column({ name: 'idempotency_key' }) idempotencyKey!: string;

  @Column({ type: 'jsonb' }) snapshot!: RedemptionSnapshot;
}
