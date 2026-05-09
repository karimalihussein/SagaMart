import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { RetailerService } from '../retailers/retailer.service';
import { SEED, slugId } from './seed-constants';

/** Populates deterministic marketing graph for classroom demos — restart-safe idempotent creates. */
@Injectable()
export class RetailerBootstrapService implements OnApplicationBootstrap {
  private readonly log = new Logger(RetailerBootstrapService.name);
  constructor(private readonly retailers: RetailerService) {}

  async onApplicationBootstrap() {
    const graph: Array<{ id: keyof typeof SEED.retailerIds; partner: keyof typeof SEED.partnerIds }> = [
      { id: 'mcd', partner: 'amazon' },
      { id: 'bk', partner: 'noon' },
      { id: 'ph', partner: 'talabat' },
      { id: 'kfc', partner: 'amazon' },
      { id: 'starbucks', partner: 'noon' },
    ];
    const locs = [
      { city: 'Cairo', country: 'EG', lat: 30.0444, lng: 31.2357 },
      { city: 'Ismailia', country: 'EG', lat: 30.5965, lng: 32.2719 },
      { city: 'Riyadh', country: 'SA', lat: 24.7136, lng: 46.6753 },
      { city: 'Jeddah', country: 'SA', lat: 21.5433, lng: 39.1728 },
    ];
    let created = 0;
    let locAdded = 0;
    try {
      for (let i = 0; i < graph.length; i++) {
        const g = graph[i];
        const name = ['McDonalds', 'Burger King', 'Pizza Hut', 'KFC', 'Starbucks'][i];
        const rid = SEED.retailerIds[g.id];
        const pid = SEED.partnerIds[g.partner];
        const cats =
          name === 'Starbucks'
            ? [SEED.categories.coffee]
            : [SEED.categories.fastFood, ...(name === 'McDonalds' ? [SEED.categories.desserts] : [])];
        const tags = [SEED.tags.popular, ...(i % 2 ? [SEED.tags.trending] : [SEED.tags.family])];
        await this.retailers.create({
          retailerId: rid,
          name,
          businessPartnerId: pid,
          categoryIds: cats,
          tagIds: tags,
        });
        created++;
      }
      for (const slug of ['mcd', 'bk'] as const) {
        const r = SEED.retailerIds[slug];
        for (const L of locs) {
          await this.retailers.addLocation(r, {
            address: `${slug.toUpperCase()} ${L.city} flagship`,
            city: L.city,
            countryCode: L.country,
            lat: L.lat,
            lng: L.lng,
          });
          locAdded++;
        }
      }
      if (process.env.SEED_LARGE_DATA === 'true') {
        const partnerKeys = Object.keys(SEED.partnerIds) as (keyof typeof SEED.partnerIds)[];
        const catRot = Object.values(SEED.categories);
        const tagRot = Object.values(SEED.tags);
        for (let i = 0; i < 995; i++) {
          const pid = SEED.partnerIds[partnerKeys[i % partnerKeys.length]];
          const rid = slugId('retailer', `lab-${i}`);
          const cats = [catRot[i % catRot.length], catRot[(i + 3) % catRot.length]];
          const tags = [tagRot[i % tagRot.length], tagRot[(i + 5) % tagRot.length]];
          await this.retailers.create({
            retailerId: rid,
            name: `Lab Retailer ${i}`,
            businessPartnerId: pid,
            categoryIds: cats,
            tagIds: tags,
          });
          created++;
          if (i < 20 && i % 5 === 0) {
            await this.retailers.addLocation(rid, {
              address: `Lab ${i} demo plaza`,
              city: locs[i % locs.length].city,
              countryCode: locs[i % locs.length].country,
              lat: locs[i % locs.length].lat,
              lng: locs[i % locs.length].lng,
            });
            locAdded++;
          }
        }
      }
      this.log.log(`bootstrap retailers=${created} locations=${locAdded}`);
    } catch (e: any) {
      this.log.error(`seed failed ${e.message}`);
    }
  }
}
