import type { VoucherSnapshot } from '../../domain/voucher/voucher-snapshot.interface';
import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { VoucherAggregate } from '../../domain/voucher/entities/voucher.aggregate';
import type { OutboxEnvelope, VoucherRepository } from '../../domain/voucher/voucher.repository';
import { VoucherOrmEntity } from '../persistence/entities/voucher.orm-entity';
import { OutboxOrmEntity } from '../persistence/entities/outbox.orm-entity';

@Injectable()
export class TypeOrmVoucherRepository implements VoucherRepository {
  constructor(
    @InjectDataSource()
    private readonly ds: DataSource,
  ) {}

  private voucherRepo(): Repository<VoucherOrmEntity> {
    return this.ds.getRepository(VoucherOrmEntity);
  }

  async save(voucher: VoucherAggregate, outbox: OutboxEnvelope[]): Promise<void> {
    const snapshot = voucher.toSnapshot();
    await this.ds.transaction(async (manager: EntityManager) => {
      await manager.save(VoucherOrmEntity, {
        id: snapshot.id,
        code: snapshot.code,
        snapshot,
      });
      for (const e of outbox) {
        await manager.insert(OutboxOrmEntity, {
          id: e.id,
          type: e.type,
          payload: e.payload as Record<string, unknown>,
          occurredAt: e.occurredAt,
          correlationId: e.correlationId ?? null,
          processed: false,
          processedAt: null,
        });
      }
    });
  }

  async findById(id: string): Promise<VoucherAggregate | null> {
    const row = await this.voucherRepo().findOne({ where: { id } });
    return row ? VoucherAggregate.fromSnapshot(row.snapshot as VoucherSnapshot) : null;
  }

  async findByCode(code: string): Promise<VoucherAggregate | null> {
    const row = await this.voucherRepo().findOne({ where: { code } });
    return row ? VoucherAggregate.fromSnapshot(row.snapshot as VoucherSnapshot) : null;
  }

  async list(
    filter: { clientId?: string },
    page: number,
    size: number,
  ): Promise<{ items: VoucherAggregate[]; total: number }> {
    const qb = this.voucherRepo().createQueryBuilder('v');
    if (filter.clientId) qb.where("(v.snapshot->>'clientId') = :cid", { cid: filter.clientId });
    const total = await qb.clone().getCount();
    qb.orderBy('v.id', 'ASC').skip(page * size).take(size);
    const rows = await qb.getMany();
    return {
      items: rows.map(r => VoucherAggregate.fromSnapshot(r.snapshot as VoucherSnapshot)),
      total,
    };
  }
}
