import { Column, Entity, JoinColumn, ManyToOne, OneToMany, PrimaryColumn } from 'typeorm';

@Entity({ name: 'retailers' })
export class RetailerOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 256 })
  name!: string;

  @Column({ name: 'business_partner_id', type: 'uuid' })
  businessPartnerId!: string;

  @Column({ name: 'category_ids', type: 'uuid', array: true })
  categoryIds!: string[];

  @Column({ name: 'tag_ids', type: 'uuid', array: true })
  tagIds!: string[];

  @OneToMany(() => RetailerLocationOrmEntity, l => l.retailer, { cascade: true })
  locations!: RetailerLocationOrmEntity[];
}

@Entity({ name: 'retailer_locations' })
export class RetailerLocationOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @ManyToOne(() => RetailerOrmEntity, r => r.locations, {
    orphanedRowAction: 'delete',
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'retailer_id' })
  retailer!: RetailerOrmEntity;

  @Column({ name: 'retailer_id', type: 'uuid' })
  retailerId!: string;

  @Column({ type: 'text' }) address!: string;
  @Column({ type: 'text' }) city!: string;
  @Column({ name: 'country_code', length: 2 }) countryCode!: string;

  @Column({ type: 'double precision' }) lat!: number;
  @Column({ type: 'double precision' }) lng!: number;
}
