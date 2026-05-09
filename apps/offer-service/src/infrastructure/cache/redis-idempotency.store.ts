import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import Redis from 'ioredis';
import { IdempotencyStorePort } from '../../application/ports/idempotency-store.port';

/**
 * Prefer Redis (`REDIS_URL`) for horizontally safe idempotent redemption; fall back to in-process Map for tests.
 */
@Injectable()
export class RedisBackedIdempotencyStore implements IdempotencyStorePort, OnModuleInit, OnModuleDestroy {
  private redis: Redis | null = null;
  private readonly fallback = new Map<string, string>();

  onModuleInit() {
    const url = process.env.REDIS_URL?.trim();
    if (url) this.redis = new Redis(url);
  }

  async onModuleDestroy() {
    await this.redis?.quit()?.catch(() => undefined);
  }

  async get<T>(key: string): Promise<T | null> {
    if (this.redis) {
      const raw = await this.redis.get(key);
      return raw ? (JSON.parse(raw) as T) : null;
    }
    const m = this.fallback.get(key);
    return m ? (JSON.parse(m) as T) : null;
  }

  async put<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    const raw = JSON.stringify(value);
    if (this.redis) {
      await this.redis.set(key, raw, 'EX', Math.max(ttlSeconds, 1));
      return;
    }
    this.fallback.set(key, raw);
  }
}
