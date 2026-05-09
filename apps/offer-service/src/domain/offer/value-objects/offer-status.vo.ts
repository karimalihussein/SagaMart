export type OfferStatus = 'DRAFT' | 'ACTIVE' | 'EXPIRED' | 'DEPLETED' | 'ARCHIVED';

export const OfferStatus = {
  values: ['DRAFT', 'ACTIVE', 'EXPIRED', 'DEPLETED', 'ARCHIVED'] as const,
  isTerminal: (s: OfferStatus) => s === 'EXPIRED' || s === 'DEPLETED' || s === 'ARCHIVED',
};
