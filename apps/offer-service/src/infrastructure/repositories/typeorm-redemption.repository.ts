import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { RedemptionRepository } from '../../domain/redemption/redemption.repository';
import { Redemption, RedemptionSnapshot } from '../../domain/redemption/entities/redemption.entity';
import { RedemptionOrmEntity } from '../persistence/entities/redemption.orm-entity';
import { reviveRedemptionSnapshot } from '../persistence/mappers/redemption-snapshot.revival';

@Injectable()
export class TypeOrmRedemptionRepository implements RedemptionRepository {
  constructor(
    @InjectDataSource()
    private readonly ds: DataSource,
  ) {}

  private repo(): Repository<RedemptionOrmEntity> {
    return this.ds.getRepository(RedemptionOrmEntity);
  }

  async save(r: Redemption): Promise<void> {
    const snapshot = r.toSnapshot();
    await this.repo().save({
      id: snapshot.id,
      idempotencyKey: snapshot.idempotencyKey,
      snapshot,
    });
  }

  async findById(id: string): Promise<Redemption | null> {
    const row = await this.repo().findOne({ where: { id } });
    if (!row) return null;
    return Redemption.fromSnapshot(reviveRedemptionSnapshot(row.snapshot as RedemptionSnapshot));
  }

  async findByIdempotencyKey(key: string): Promise<Redemption | null> {
    const row = await this.repo().findOne({ where: { idempotencyKey: key } });
    if (!row) return null;
    return Redemption.fromSnapshot(reviveRedemptionSnapshot(row.snapshot as RedemptionSnapshot));
  }
}
