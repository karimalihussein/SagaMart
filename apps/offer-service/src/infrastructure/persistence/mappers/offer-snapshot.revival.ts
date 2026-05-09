import { OfferSnapshot } from '../../../domain/offer/entities/offer.aggregate';

/** JSONB returns ISO date strings — rehydrate for domain factories. */
export function reviveOfferSnapshot(raw: OfferSnapshot): OfferSnapshot {
  if (raw.codeStorage === 'relational') {
    return { ...raw, codes: [] };
  }
  const codes = raw.codes ?? [];
  return {
    ...raw,
    codes: codes.map(c => ({
      ...c,
      reservedAt: toDate(c.reservedAt as unknown),
      redeemedAt: toDate(c.redeemedAt as unknown),
    })),
  };
}

function toDate(v: unknown): Date | null {
  if (v == null) return null;
  if (v instanceof Date) return v;
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d;
}
