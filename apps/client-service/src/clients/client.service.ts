import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { v4 as uuid } from 'uuid';
import { ClientOrmEntity } from '../infrastructure/persistence/entities/client.orm-entity';

export interface Client {
  id: string;
  userId: string;
  displayName: string;
  countryCode?: string | null;
  balanceMinor: bigint;
  currency: string;
}

@Injectable()
export class ClientService {
  constructor(
    @InjectRepository(ClientOrmEntity)
    private readonly repo: Repository<ClientOrmEntity>,
  ) {}

  private toDomain(c: ClientOrmEntity): Client {
    return {
      id: c.id,
      userId: c.userId,
      displayName: c.displayName,
      countryCode: c.countryCode,
      balanceMinor: BigInt(c.balanceMinor ?? '0'),
      currency: c.currency,
    };
  }

  async findByUserId(userId: string): Promise<Client | null> {
    const row = await this.repo.findOne({ where: { userId } });
    return row ? this.toDomain(row) : null;
  }

  async create(userId: string, displayName: string, explicitId?: string, countryCode?: string): Promise<Client> {
    if (explicitId) {
      const existing = await this.repo.findOne({ where: { id: explicitId } });
      if (existing) return this.toDomain(existing);
    }
    const id = explicitId ?? uuid();
    const row = this.repo.create({
      id,
      userId,
      displayName,
      countryCode: countryCode ?? null,
      balanceMinor: '0',
      currency: 'SAR',
    });
    await this.repo.save(row);
    return this.toDomain(row);
  }

  async get(id: string): Promise<Client> {
    const row = await this.repo.findOne({ where: { id } });
    if (!row) throw new Error('Client not found');
    return this.toDomain(row);
  }

  async list(page = 0, size = 20): Promise<{ items: Client[]; total: number }> {
    const [rows, total] = await this.repo.findAndCount({
      order: { id: 'ASC' },
      skip: page * size,
      take: size,
    });
    return { items: rows.map(r => this.toDomain(r)), total };
  }

  async exists(id: string): Promise<boolean> {
    return (await this.repo.count({ where: { id } })) > 0;
  }
}
