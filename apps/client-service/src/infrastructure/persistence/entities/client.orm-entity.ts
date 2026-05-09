import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity({ name: 'clients' })
export class ClientOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'varchar', length: 128, unique: true })
  userId!: string;

  @Column({ name: 'display_name', type: 'varchar', length: 256 })
  displayName!: string;

  @Column({ name: 'country_code', type: 'varchar', length: 2, nullable: true })
  countryCode!: string | null;

  @Column({ name: 'balance_minor', type: 'bigint', default: '0' })
  balanceMinor!: string;

  @Column({ type: 'varchar', length: 3, default: 'SAR' })
  currency!: string;
}

@Entity({ name: 'client_transactions' })
@Index('idx_client_tx_client', ['clientId'])
export class ClientTransactionOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ name: 'client_id', type: 'uuid' })
  clientId!: string;

  @Column({ type: 'varchar', length: 32 })
  type!: string;

  @Column({ name: 'reference_id', type: 'varchar', length: 128 })
  referenceId!: string;

  @Column({ name: 'amount_minor', type: 'bigint' })
  amountMinor!: string;

  @Column({ type: 'varchar', length: 3 })
  currency!: string;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'idempotency_key', type: 'varchar', length: 256, unique: true })
  idempotencyKey!: string;
}
