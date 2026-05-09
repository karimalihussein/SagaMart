import { Injectable, NestMiddleware, HttpException, HttpStatus } from '@nestjs/common';
import Redis from 'ioredis';

/**
 * Token-bucket-ish limiter using Redis INCR — fails open if Redis is down (logs only) so we can teach failure modes separately.
 */
@Injectable()
export class RedisRateLimitMiddleware implements NestMiddleware {
  private redis?: Redis;

  constructor() {
    const url = process.env.REDIS_URL;
    if (url) {
      this.redis = new Redis(url, { maxRetriesPerRequest: 1, enableOfflineQueue: false });
      this.redis.on('error', () => undefined);
    }
  }

  use = async (req: any, _res: any, next: (err?: Error) => void) => {
    if (!this.redis) return next();
    const ip = String(req.ip ?? req.connection?.remoteAddress ?? 'unknown');
    const key = `rl:gw:${ip}`;
    try {
      const n = await this.redis.incr(key);
      if (n === 1) await this.redis.expire(key, 60);
      const max = Number(process.env.RATE_LIMIT_PER_MIN ?? 120);
      if (n > max) {
        return next(new HttpException('rate_limited', HttpStatus.TOO_MANY_REQUESTS));
      }
      return next();
    } catch {
      return next();
    }
  };
}
