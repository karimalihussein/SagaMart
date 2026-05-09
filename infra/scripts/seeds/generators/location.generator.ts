/** Geo rotation for repeatable branch placement (strategy: round-robin MENA anchors). */

import { MENA_CITIES } from '../datasets/catalog';

export function geoAnchor(slotIndex: number) {
  return MENA_CITIES[slotIndex % MENA_CITIES.length]!;
}

export function jitter(base: number, spread: number, noise: () => number) {
  return base + (noise() - 0.5) * spread;
}
