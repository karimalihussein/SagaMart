/**
 * Money — Value Object.
 *
 * Pure domain. No framework imports. No `@Injectable`. No JSON adapters.
 * If you find yourself wanting to add `class-transformer` decorators here,
 * stop — that belongs in the application/dto layer.
 */
export class Money {
  private constructor(
    public readonly amountMinor: bigint,
    public readonly currency: string,
  ) {}

  static of(amountMinor: number | bigint, currency: string): Money {
    if (!currency || currency.length !== 3) throw new InvalidMoneyError(`bad currency: ${currency}`);
    const minor = typeof amountMinor === 'bigint' ? amountMinor : BigInt(amountMinor);
    if (minor < 0n) throw new InvalidMoneyError('negative money not allowed');
    return new Money(minor, currency.toUpperCase());
  }

  add(other: Money): Money     { this.assertCurrency(other); return new Money(this.amountMinor + other.amountMinor, this.currency); }
  sub(other: Money): Money     { this.assertCurrency(other); return new Money(this.amountMinor - other.amountMinor, this.currency); }
  equals(other: Money): boolean { return this.currency === other.currency && this.amountMinor === other.amountMinor; }
  isLessThan(other: Money): boolean { this.assertCurrency(other); return this.amountMinor < other.amountMinor; }

  private assertCurrency(other: Money) {
    if (this.currency !== other.currency) {
      throw new InvalidMoneyError(`currency mismatch ${this.currency} vs ${other.currency}`);
    }
  }
}

export class InvalidMoneyError extends Error {
  constructor(msg: string) { super(msg); this.name = 'InvalidMoneyError'; }
}
