/** Offer deterministic keys (+ title templates wired in orchestration). */

import { slugId } from '../deterministic';

export function offerSlugRelational(profileKey: string, ordinal: number): string {
  return `rel:${profileKey}:${ordinal}`;
}

export function offerIdRelational(profileKey: string, ordinal: number): string {
  return slugId('offer', offerSlugRelational(profileKey, ordinal));
}
