import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { OfferAggregate, OfferSnapshot } from '../../domain/offer/entities/offer.aggregate';
import { OfferRepository, OutboxEnvelope } from '../../domain/offer/offer.repository';
import { OfferOrmEntity } from '../persistence/entities/offer.orm-entity';
import { OutboxOrmEntity } from '../persistence/entities/outbox.orm-entity';
import { reviveOfferSnapshot } from '../persistence/mappers/offer-snapshot.revival';

@Injectable()
export class TypeOrmOfferRepository implements OfferRepository {
  constructor(
    @InjectDataSource()
    private readonly ds: DataSource,
  ) {}

  private offersRepo(): Repository<OfferOrmEntity> {
    return this.ds.getRepository(OfferOrmEntity);
  }

  async appendOutbox(outboxEvents: OutboxEnvelope[]): Promise<void> {
    if (!outboxEvents.length) return;
    await this.ds.transaction(async (manager: EntityManager) => {
      await this.flushOutbox(manager, outboxEvents);
    });
  }

  /** Public for redemption orchestrator local transactions (relational code pool path). */
  async saveWithManager(manager: EntityManager, offer: OfferAggregate, outboxEvents: OutboxEnvelope[]) {
    const snapshot = offer.toSnapshot();
    await manager.save(OfferOrmEntity, {
      id: snapshot.id,
      retailerId: snapshot.retailerId,
      snapshot,
    });
    await this.flushOutbox(manager, outboxEvents);
  }

  private async flushOutbox(manager: EntityManager, outboxEvents: OutboxEnvelope[]) {
    for (const e of outboxEvents) {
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
  }

  async save(offer: OfferAggregate, outboxEvents: OutboxEnvelope[]): Promise<void> {
    await this.ds.transaction(async (manager: EntityManager) => {
      await this.saveWithManager(manager, offer, outboxEvents);
    });
  }

  private async hydrateRelationalCounters(aggregate: OfferAggregate) {
    const rows = (await this.ds.query(
      `
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status = 'AVAILABLE')::int AS avail
      FROM offer_codes
      WHERE offer_id = $1
      `,
      [aggregate.id],
    )) as Array<{ total: number; avail: number }>;
    aggregate.hydrateRelationalCounters(Number(rows?.[0]?.total ?? 0), Number(rows?.[0]?.avail ?? 0));
  }

  async findById(id: string): Promise<OfferAggregate | null> {
    const row = await this.offersRepo().findOne({ where: { id } });
    if (!row) return null;
    const snap = reviveOfferSnapshot(row.snapshot as OfferSnapshot);
    const agg = OfferAggregate.fromSnapshot(snap);
    if (agg.usesRelationalCodes) {
      await this.hydrateRelationalCounters(agg);
    }
    return agg;
  }

  async list(
    filter: { retailerId?: string },
    page: number,
    size: number,
  ): Promise<{ items: OfferAggregate[]; total: number }> {
    const qb = this.offersRepo().createQueryBuilder('o');
    if (filter.retailerId) {
      qb.where('o.retailer_id = :rid', { rid: filter.retailerId });
    }
    const total = await qb.clone().getCount();
    qb.orderBy('o.id', 'ASC').skip(page * size).take(size);
    const rows = await qb.getMany();
    return {
      items: rows.map((r: OfferOrmEntity) =>
        OfferAggregate.fromSnapshot(reviveOfferSnapshot(r.snapshot as OfferSnapshot)),
      ),
      total,
    };
  }
}
