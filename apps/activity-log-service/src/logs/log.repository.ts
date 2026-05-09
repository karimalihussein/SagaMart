import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { v4 as uuid } from 'uuid';
import { ActivityLogOrmEntity } from './activity-log.orm-entity';

/** Append-only audit projector surface — Postgres is the persistence truth in load-test setups. */
export interface ActivityLogEntry {
  id: string;
  occurredAt: Date;
  eventType: string;
  actorId?: string;
  actorRole?: string;
  subjectType: string;
  subjectId: string;
  correlationId?: string;
  payload: unknown;
}

@Injectable()
export class LogRepository {
  constructor(
    @InjectRepository(ActivityLogOrmEntity)
    private readonly repo: Repository<ActivityLogOrmEntity>,
  ) {}

  private rowToEntry(r: ActivityLogOrmEntity): ActivityLogEntry {
    return {
      id: r.id,
      occurredAt: r.occurredAt,
      eventType: r.eventType,
      actorId: r.actorId ?? undefined,
      actorRole: r.actorRole ?? undefined,
      subjectType: r.subjectType,
      subjectId: r.subjectId,
      correlationId: r.correlationId ?? undefined,
      payload: r.payload,
    };
  }

  async append(entry: Omit<ActivityLogEntry, 'id' | 'occurredAt'> & { occurredAt?: Date }): Promise<ActivityLogEntry> {
    const id = uuid();
    const occurredAt = entry.occurredAt ?? new Date();
    const row = this.repo.create({
      id,
      occurredAt,
      eventType: entry.eventType,
      actorId: entry.actorId ?? null,
      actorRole: entry.actorRole ?? null,
      subjectType: entry.subjectType,
      subjectId: entry.subjectId,
      correlationId: entry.correlationId ?? null,
      payload: entry.payload as Record<string, unknown>,
    });
    await this.repo.save(row);
    return this.rowToEntry(row);
  }

  async bySubject(type: string, id: string): Promise<ActivityLogEntry[]> {
    const rows = await this.repo.find({
      where: { subjectType: type, subjectId: id },
      order: { occurredAt: 'DESC' },
      take: 500,
    });
    return rows.map(r => this.rowToEntry(r));
  }

  async byCorrelation(corrId: string): Promise<ActivityLogEntry[]> {
    const rows = await this.repo.find({
      where: { correlationId: corrId },
      order: { occurredAt: 'ASC' },
      take: 2000,
    });
    return rows.map(r => this.rowToEntry(r));
  }
}
