import { Money } from '../value-objects/money.vo';

/**
 * Domain policies — pure functions that encode invariants.
 *
 * Pulling them out of the aggregate keeps the aggregate readable AND lets us
 * test rules without instantiating an aggregate. Keep them small and named.
 */
export const OfferPolicies = {
  discountIsLessThanPrice(price: Money, discount: Money): boolean {
    return discount.isLessThan(price);
  },

  expiryIsInFuture(expiresAt: Date, now: Date): boolean {
    return expiresAt.getTime() > now.getTime();
  },

  hasEnoughCodes(totalCodes: number): boolean {
    return totalCodes > 0 && totalCodes <= 1_000_000;     // arbitrary upper bound to catch typos
  },
};
