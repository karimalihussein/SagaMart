import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';

/** Postgres-backed SKIP LOCKED reserve path for relational code storage at scale (Strategy pattern). */
@Injectable()
export class OfferCodesPoolService {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}
  /** Pick one AVAILABLE row and mark RESERVED inside the caller's transaction. */
  async reserve(
    manager: EntityManager,
    offerId: string,
    sagaId: string,
    now: Date,
  ): Promise<string | undefined> {
    const rows = (await manager.query(
      `
      WITH picked AS (
        SELECT code
        FROM offer_codes
        WHERE offer_id = $1 AND status = 'AVAILABLE'
        FOR UPDATE SKIP LOCKED
        LIMIT 1
      )
      UPDATE offer_codes oc
      SET status = 'RESERVED',
          reserved_by = $2,
          reserved_at = $3
      FROM picked p
      WHERE oc.offer_id = $1 AND oc.code = p.code
      RETURNING oc.code
      `,
      [offerId, sagaId, now],
    )) as Array<{ code: string }>;
    return rows?.[0]?.code;
  }

  async release(
    manager: EntityManager,
    offerId: string,
    code: string,
    sagaId: string,
  ): Promise<boolean> {
    const rows = (await manager.query(
      `
      UPDATE offer_codes
      SET status = 'AVAILABLE',
          reserved_by = NULL,
          reserved_at = NULL
      WHERE offer_id = $1 AND code = $2 AND reserved_by = $3 AND status = 'RESERVED'
      RETURNING code
      `,
      [offerId, code, sagaId],
    )) as unknown[];
    return rows.length > 0;
  }

  async finalize(
    manager: EntityManager,
    offerId: string,
    code: string,
    sagaId: string,
    clientId: string,
    now: Date,
  ): Promise<boolean> {
    const rows = (await manager.query(
      `
      UPDATE offer_codes
      SET status = 'REDEEMED',
          redeemed_by = $4,
          redeemed_at = $5
      WHERE offer_id = $1 AND code = $2 AND reserved_by = $3 AND status = 'RESERVED'
      RETURNING code
      `,
      [offerId, code, sagaId, clientId, now],
    )) as unknown[];
    return rows.length > 0;
  }

  async offerHasNoLivingInventory(manager: EntityManager, offerId: string): Promise<boolean> {
    const rows = (await manager.query(
      `
      SELECT
        COUNT(*) FILTER (WHERE status = 'AVAILABLE')::int AS a,
        COUNT(*) FILTER (WHERE status = 'RESERVED')::int AS rsv
      FROM offer_codes
      WHERE offer_id = $1
      `,
      [offerId],
    )) as Array<{ a: number; rsv: number }>;
    const r = rows?.[0];
    if (!r) return false;
    return r.a === 0 && r.rsv === 0;
  }

  async countAvailable(manager: EntityManager, offerId: string): Promise<number> {
    const rows = (await manager.query(
      `SELECT COUNT(*)::int AS c FROM offer_codes WHERE offer_id = $1 AND status = 'AVAILABLE'`,
      [offerId],
    )) as Array<{ c: number }>;
    return Number(rows?.[0]?.c ?? 0);
  }

  async countAvailableDatasource(offerId: string): Promise<number> {
    const rows = (await this.ds.query(
      `SELECT COUNT(*)::int AS c FROM offer_codes WHERE offer_id = $1 AND status = 'AVAILABLE'`,
      [offerId],
    )) as Array<{ c: number }>;
    return Number(rows?.[0]?.c ?? 0);
  }

  /** Paged slices for ops / debugging — not for exporting millions of codes. */
  async listSlice(
    offerId: string,
    limit = 500,
    offset = 0,
  ): Promise<Array<{ code: string; status: string }>> {
    return (await this.ds.query(
      `
      SELECT code, status FROM offer_codes
      WHERE offer_id = $1
      ORDER BY code ASC
      LIMIT $2 OFFSET $3
      `,
      [offerId, limit, offset],
    )) as Array<{ code: string; status: string }>;
  }
}
