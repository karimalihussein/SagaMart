import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { v4 as uuid } from 'uuid';
import { RetailEventPublisher } from '../messaging/retail-event.publisher';
import { RetailerOrmEntity, RetailerLocationOrmEntity } from '../infrastructure/persistence/entities/retailer.orm-entity';

export interface RetailerLocation {
  id: string;
  address: string;
  city: string;
  countryCode: string;
  lat: number;
  lng: number;
}

export interface Retailer {
  id: string;
  name: string;
  businessPartnerId: string;
  categoryIds: string[];
  tagIds: string[];
  locations: RetailerLocation[];
}

@Injectable()
export class RetailerService {
  constructor(
    @InjectRepository(RetailerOrmEntity)
    private readonly repo: Repository<RetailerOrmEntity>,
    private readonly publisher: RetailEventPublisher,
  ) {}

  private toDomain(r: RetailerOrmEntity): Retailer {
    const locs = r.locations ?? [];
    return {
      id: r.id,
      name: r.name,
      businessPartnerId: r.businessPartnerId,
      categoryIds: [...(r.categoryIds ?? [])],
      tagIds: [...(r.tagIds ?? [])],
      locations: locs.map(l => ({
        id: l.id,
        address: l.address,
        city: l.city,
        countryCode: l.countryCode,
        lat: l.lat,
        lng: l.lng,
      })),
    };
  }

  async create(input: {
    retailerId?: string;
    name: string;
    businessPartnerId: string;
    categoryIds: string[];
    tagIds: string[];
  }): Promise<Retailer> {
    const id = input.retailerId ?? uuid();
    const existing = await this.repo.findOne({ where: { id }, relations: { locations: true } });
    if (existing) return this.toDomain(existing);

    const row = this.repo.create({
      id,
      name: input.name,
      businessPartnerId: input.businessPartnerId,
      categoryIds: [...input.categoryIds],
      tagIds: [...input.tagIds],
      locations: [],
    });
    await this.repo.save(row);
    void this.publisher.emit('retailer.created', {
      id,
      name: input.name,
      business_partner_id: input.businessPartnerId,
      entityId: id,
      event: 'retailer.created',
    });
    return this.toDomain(await this.repo.findOneOrFail({ where: { id }, relations: { locations: true } }));
  }

  async update(input: { id: string; name?: string; categoryIds?: string[]; tagIds?: string[] }): Promise<Retailer> {
    const row = await this.repo.findOne({ where: { id: input.id }, relations: { locations: true } });
    if (!row) throw new Error('Retailer not found');
    if (input.name !== undefined) row.name = input.name;
    if (input.categoryIds) row.categoryIds = [...input.categoryIds];
    if (input.tagIds) row.tagIds = [...input.tagIds];
    await this.repo.save(row);
    void this.publisher.emit('retailer.updated', {
      id: row.id,
      name: row.name,
      entityId: row.id,
      event: 'retailer.updated',
    });
    return this.toDomain(row);
  }

  async delete(id: string): Promise<boolean> {
    const r = await this.repo.findOne({ where: { id } });
    if (!r) return false;
    await this.repo.delete({ id });
    void this.publisher.emit('retailer.deleted', { id, entityId: id, event: 'retailer.deleted' });
    return true;
  }

  async get(id: string): Promise<Retailer> {
    const row = await this.repo.findOne({ where: { id }, relations: { locations: true } });
    if (!row) throw new Error('Retailer not found');
    return this.toDomain(row);
  }

  async list(page = 0, size = 20): Promise<{ items: Retailer[]; total: number }> {
    const [rows, total] = await this.repo.findAndCount({
      order: { id: 'ASC' },
      skip: page * size,
      take: size,
      relations: { locations: true },
    });
    return { items: rows.map(r => this.toDomain(r)), total };
  }

  async addLocation(
    retailerId: string,
    loc: { address: string; city: string; countryCode: string; lat: number; lng: number },
  ): Promise<RetailerLocation & { retailerId: string }> {
    const r = await this.repo.findOne({ where: { id: retailerId }, relations: { locations: true } });
    if (!r) throw new Error('Retailer not found');
    const id = uuid();
    const locRow = new RetailerLocationOrmEntity();
    locRow.id = id;
    locRow.retailerId = r.id;
    locRow.retailer = r;
    locRow.address = loc.address;
    locRow.city = loc.city;
    locRow.countryCode = loc.countryCode;
    locRow.lat = loc.lat;
    locRow.lng = loc.lng;
    r.locations = [...(r.locations ?? []), locRow];
    await this.repo.save(r);
    void this.publisher.emit('retailer.updated', {
      id: r.id,
      name: r.name,
      entityId: r.id,
      event: 'retailer.location_added',
      location_id: id,
    });
    return { retailerId: r.id, id, ...loc };
  }
}
