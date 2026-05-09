/**
 * Scaling profiles drive fan-out realism (CQRS projections, SKIP LOCKED pools, pagination).
 * Enterprise totals are intentionally aggressive — allocate disk + RAM (~2GB Postgres + heap for generator).
 */

export type ScaleProfileName = 'small' | 'medium' | 'large' | 'enterprise';

export interface ScaleProfile {
  retailers: number;
  offersRelational: number;
  codesPerOffer: number;
  /** Portion [0..1] of codes materialized already REDEEMED for search + audit realism */
  redeemedCodeRatio: number;
  /** Portion [0..1] RESERVED simulation */
  reservedCodeRatio: number;
  clients: number;
  transactions: number;
  vouchers: number;
  activityLogs: number;
  /** Expected retail locations (~ retailers * multiplier) — generator rounds per retailer */
  locationsPerRetailerMin: number;
  locationsPerRetailerMax: number;
  elasticsearchBatchSize: number;
  pgChunkSize: number;
  rabbitBatchSize: number;
}

export const SCALE_PROFILES: Record<ScaleProfileName, ScaleProfile> = {
  small: {
    retailers: 10,
    offersRelational: 8,
    codesPerOffer: 500,
    redeemedCodeRatio: 0.04,
    reservedCodeRatio: 0.01,
    clients: 200,
    transactions: 400,
    vouchers: 30,
    activityLogs: 800,
    locationsPerRetailerMin: 1,
    locationsPerRetailerMax: 3,
    elasticsearchBatchSize: 200,
    pgChunkSize: 500,
    rabbitBatchSize: 50,
  },
  medium: {
    retailers: 80,
    offersRelational: 40,
    codesPerOffer: 5000,
    redeemedCodeRatio: 0.05,
    reservedCodeRatio: 0.01,
    clients: 5000,
    transactions: 25_000,
    vouchers: 800,
    activityLogs: 15_000,
    locationsPerRetailerMin: 2,
    locationsPerRetailerMax: 5,
    elasticsearchBatchSize: 500,
    pgChunkSize: 2000,
    rabbitBatchSize: 100,
  },
  large: {
    retailers: 400,
    offersRelational: 80,
    codesPerOffer: 15_000,
    redeemedCodeRatio: 0.06,
    reservedCodeRatio: 0.015,
    clients: 20_000,
    transactions: 60_000,
    vouchers: 2500,
    activityLogs: 50_000,
    locationsPerRetailerMin: 3,
    locationsPerRetailerMax: 8,
    elasticsearchBatchSize: 1000,
    pgChunkSize: 5000,
    rabbitBatchSize: 200,
  },
  enterprise: {
    retailers: 1000,
    offersRelational: 120,
    codesPerOffer: 10_000,
    redeemedCodeRatio: 0.08,
    reservedCodeRatio: 0.02,
    clients: 50_000,
    transactions: 120_000,
    vouchers: 5000,
    activityLogs: 150_000,
    locationsPerRetailerMin: 3,
    locationsPerRetailerMax: 10,
    elasticsearchBatchSize: 2000,
    pgChunkSize: 8000,
    rabbitBatchSize: 300,
  },
};
