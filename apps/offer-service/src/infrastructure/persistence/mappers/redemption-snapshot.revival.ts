import { RedemptionSnapshot } from '../../../domain/redemption/entities/redemption.entity';

export function reviveRedemptionSnapshot(raw: RedemptionSnapshot): RedemptionSnapshot {
  return {
    ...raw,
    createdAtMs: typeof raw.createdAtMs === 'number' ? raw.createdAtMs : Number(raw.createdAtMs),
  };
}
