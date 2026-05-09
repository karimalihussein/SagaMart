import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

/** Normalized code pool for high-volume offers (enterprise seed / bulk load). */
@Entity({ name: 'offer_codes' })
@Index('idx_offer_codes_offer_status', ['offerId', 'status'])
@Index('idx_offer_codes_lookup', ['offerId', 'code'])
export class OfferCodeOrmEntity {
  @PrimaryColumn({ name: 'offer_id', type: 'uuid' })
  offerId!: string;

  @PrimaryColumn({ type: 'varchar', length: 80 })
  code!: string;

  @Column({ type: 'varchar', length: 20 })
  status!: string;

  @Column({ name: 'reserved_by', type: 'varchar', length: 64, nullable: true })
  reservedBy!: string | null;

  @Column({ name: 'reserved_at', type: 'timestamp with time zone', nullable: true })
  reservedAt!: Date | null;

  @Column({ name: 'redeemed_by', type: 'varchar', length: 64, nullable: true })
  redeemedBy!: string | null;

  @Column({ name: 'redeemed_at', type: 'timestamp with time zone', nullable: true })
  redeemedAt!: Date | null;
}
