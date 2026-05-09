import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';

@Entity({ name: 'outbox_messages' })
@Index(['processed', 'occurredAt'])
export class OutboxOrmEntity {
  @PrimaryColumn('uuid') id!: string;

  @Column() type!: string;

  @Column({ type: 'jsonb' }) payload!: unknown;

  @Column({ name: 'occurred_at', type: 'timestamptz' }) occurredAt!: Date;

  @Column({ name: 'correlation_id', type: 'varchar', nullable: true })
  correlationId!: string | null;

  @Column({ default: false }) processed!: boolean;

  @Column({ name: 'processed_at', type: 'timestamptz', nullable: true })
  processedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
