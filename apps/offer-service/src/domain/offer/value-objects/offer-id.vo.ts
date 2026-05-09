/**
 * Strongly-typed identity. Prevents accidentally passing a clientId where an
 * offerId is expected — a class of bug that strings never catch.
 */
export class OfferId {
  private constructor(public readonly value: string) {}
  static of(v: string) {
    if (!v || v.length < 3) throw new Error('invalid OfferId');
    return new OfferId(v);
  }
  toString() { return this.value; }
  equals(o: OfferId) { return this.value === o.value; }
}
