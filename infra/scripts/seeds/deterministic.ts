/** Deterministic RFC UUID v5 — shared across SagaMart services (keep namespace stable). */
import { v5 as uuidv5 } from 'uuid';

export const SEED_UUID_NS = 'f47ac10b-58cc-4372-a567-0e02b2c3d482';

export const slugId = (scope: string, key: string): string => uuidv5(`${scope}:${key}`, SEED_UUID_NS);

export const KNOWN_PARTNERS = [
  'amazon',
  'noon',
  'talabat',
  'hungerstation',
  'carrefour',
  'jarir',
  'stc',
  'alshaya',
  'americana',
  'panda',
] as const;

export const CATEGORY_SLUGS = [
  'fastFood',
  'coffee',
  'electronics',
  'fashion',
  'gaming',
  'grocery',
  'pharmacy',
  'fitness',
  'entertainment',
  'luxury',
] as const;

export const TAG_SLUGS = [
  'trending',
  'premium',
  'family',
  'kids',
  'hours24',
  'halal',
  'budget',
  'luxury',
  'popular',
  'delivery',
  'cashback',
  'exclusive',
] as const;
