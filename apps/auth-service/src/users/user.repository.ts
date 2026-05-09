import { Injectable } from '@nestjs/common';

export interface User { id: string; email: string; passwordHash: string; role: string; }

/**
 * In-memory user repo. The real implementation hits Postgres (DB-per-service:
 * the auth DB is owned exclusively by auth-service). No other service may
 * read this table — they get user_id from JWT claims and that's it.
 */
@Injectable()
export class UserRepository {
  private byEmail = new Map<string, User>();
  async findByEmail(email: string) { return this.byEmail.get(email) ?? null; }
  async save(u: User) { this.byEmail.set(u.email, u); }
}
