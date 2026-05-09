import { Redemption } from './entities/redemption.entity';

export const REDEMPTION_REPOSITORY = Symbol('REDEMPTION_REPOSITORY');

export interface RedemptionRepository {
  save(r: Redemption): Promise<void>;
  findById(id: string): Promise<Redemption | null>;
  findByIdempotencyKey(key: string): Promise<Redemption | null>;
}
