import { Injectable } from '@nestjs/common';
import { IdempotencyStorePort } from '../../application/ports/idempotency-store.port';

/** Process-local idempotency store (voucher-service compose file does not mount Redis today). */
@Injectable()
export class InMemoryIdempotencyStore implements IdempotencyStorePort {
  private readonly store = new Map<string, string>();

  async get<T>(key: string): Promise<T | null> {
    const raw = this.store.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  }

  async put<T>(key: string, value: T, _ttlSeconds: number): Promise<void> {
    this.store.set(key, JSON.stringify(value));
  }
}
