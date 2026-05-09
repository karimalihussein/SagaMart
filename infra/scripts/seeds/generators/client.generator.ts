/** Client + transaction bookkeeping keys (batch-friendly). */

import { slugId } from '../deterministic';

export function bulkClientSlug(i: number): string {
  return `bulk-${i}`;
}

export function bulkClientUuid(i: number): string {
  return slugId('client', bulkClientSlug(i));
}

export function bulkUserUuid(i: number): string {
  return slugId('user', bulkClientSlug(i));
}
