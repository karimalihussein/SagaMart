import { v5 as uuidv5 } from 'uuid';

const SEED_UUID_NS = 'f47ac10b-58cc-4372-a567-0e02b2c3d482';

/** Deterministic IDs — same algorithm as `retailer-service/src/seeds/seed-constants.ts`. */
export function slugId(scope: string, key: string): string {
  return uuidv5(`${scope}:${key}`, SEED_UUID_NS);
}

/** Duplicated namespace from retailer-service — DO NOT change SEED_UUID_NS without updating both repos. */
export const SEED = {
  retailerIds: {
    mcd: slugId('retailer', 'mcd'),
    bk: slugId('retailer', 'bk'),
    ph: slugId('retailer', 'ph'),
    kfc: slugId('retailer', 'kfc'),
    starbucks: slugId('retailer', 'starbucks'),
  },
  offers: {
    burger50: slugId('offer', 'burger50'),
    freeCoke: slugId('offer', 'freeCoke'),
    bogo: slugId('offer', 'bogo'),
    freeFries: slugId('offer', 'freeFries'),
    expiredLesson: slugId('offer', 'expiredLesson'),
    singleCodeLesson: slugId('offer', 'singleCodeLesson'),
  },
};

export const CLIENT = {
  karim: slugId('client', 'karim'),
};
