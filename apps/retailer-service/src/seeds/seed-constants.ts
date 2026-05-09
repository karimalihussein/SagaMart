import { v5 as uuidv5 } from 'uuid';

/** Shared namespace — keep aligned with enterprise seed-engine (`src/seeds/deterministic.ts`). */
export const SEED_UUID_NS = 'f47ac10b-58cc-4372-a567-0e02b2c3d482';

/** Deterministic RFC-4122 UUID v5 (reproducible across runs/services). */
export function slugId(scope: string, key: string): string {
  return uuidv5(`${scope}:${key}`, SEED_UUID_NS);
}

export const SEED = {
  partnerIds: {
    amazon: slugId('partner', 'amazon'),
    noon: slugId('partner', 'noon'),
    talabat: slugId('partner', 'talabat'),
    hungerstation: slugId('partner', 'hungerstation'),
    carrefour: slugId('partner', 'carrefour'),
    jarir: slugId('partner', 'jarir'),
    stc: slugId('partner', 'stc'),
    alshaya: slugId('partner', 'alshaya'),
    americana: slugId('partner', 'americana'),
    panda: slugId('partner', 'panda'),
  },
  retailerIds: {
    mcd: slugId('retailer', 'mcd'),
    bk: slugId('retailer', 'bk'),
    ph: slugId('retailer', 'ph'),
    kfc: slugId('retailer', 'kfc'),
    starbucks: slugId('retailer', 'starbucks'),
  },
  categories: {
    coffee: slugId('category', 'coffee'),
    fastFood: slugId('category', 'fastFood'),
    desserts: slugId('category', 'desserts'),
    electronics: slugId('category', 'electronics'),
    fashion: slugId('category', 'fashion'),
    gaming: slugId('category', 'gaming'),
    grocery: slugId('category', 'grocery'),
    pharmacy: slugId('category', 'pharmacy'),
    fitness: slugId('category', 'fitness'),
    entertainment: slugId('category', 'entertainment'),
    luxury: slugId('category', 'luxury'),
  },
  tags: {
    popular: slugId('tag', 'popular'),
    trending: slugId('tag', 'trending'),
    family: slugId('tag', 'family'),
    premium: slugId('tag', 'premium'),
    kids: slugId('tag', 'kids'),
    hours24: slugId('tag', 'hours24'),
    halal: slugId('tag', 'halal'),
    budget: slugId('tag', 'budget'),
    luxuryTag: slugId('tag', 'luxury'),
    delivery: slugId('tag', 'delivery'),
    cashback: slugId('tag', 'cashback'),
    exclusive: slugId('tag', 'exclusive'),
  },
};
