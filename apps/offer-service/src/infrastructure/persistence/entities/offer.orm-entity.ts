import { Column, Entity, PrimaryColumn } from 'typeorm';
import type { OfferSnapshot } from '../../../domain/offer/entities/offer.aggregate';

@Entity({ name: 'offers' })
export class OfferOrmEntity {
  @PrimaryColumn('uuid') id!: string;

  @Column({ name: 'retailer_id' }) retailerId!: string;

  @Column({ type: 'jsonb' }) snapshot!: OfferSnapshot;
}
