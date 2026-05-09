import { Injectable, Inject } from '@nestjs/common';
import { RedeemVoucherCommand } from '../commands/redeem-voucher/redeem-voucher.command';
import { VoucherRepository, VOUCHER_REPOSITORY } from '../../domain/voucher/voucher.repository';
import { CLOCK_PORT, ClockPort } from '../ports/clock.port';
import { IDEMPOTENCY_STORE_PORT, IdempotencyStorePort } from '../ports/idempotency-store.port';
import { voucherDomainEventsToOutbox } from '../mappers/voucher-domain-events-to-outbox.mapper';

export interface RedeemVoucherOutcome {
  success: boolean;
  failureReason?: string;
}

/** Coordinates redemption + idempotent responses + transactional outbox emittance. */
@Injectable()
export class VoucherRedemptionOrchestrator {
  constructor(
    @Inject(VOUCHER_REPOSITORY) private readonly vouchers: VoucherRepository,
    @Inject(CLOCK_PORT) private readonly clock: ClockPort,
    @Inject(IDEMPOTENCY_STORE_PORT) private readonly idem: IdempotencyStorePort,
  ) {}

  private key(k: string) {
    return `voucher:redeem:${k}`;
  }

  async execute(cmd: RedeemVoucherCommand): Promise<RedeemVoucherOutcome> {
    const cached = await this.idem.get<RedeemVoucherOutcome>(this.key(cmd.idempotencyKey));
    if (cached) return cached;

    const voucher = await this.vouchers.findByCode(cmd.code.trim().toUpperCase());
    if (!voucher) {
      const r = { success: false as const, failureReason: 'not_found' };
      await this.idem.put(this.key(cmd.idempotencyKey), r, 86_400);
      return r;
    }

    const outcome = voucher.redeem(cmd.clientId, this.clock.now());
    const ev = voucher.pullEvents();
    if (ev.length) {
      await this.vouchers.save(voucher, voucherDomainEventsToOutbox(ev, voucher, cmd.correlationId));
    }

    const r: RedeemVoucherOutcome = outcome.ok
      ? { success: true }
      : { success: false, failureReason: outcome.reason };

    await this.idem.put(this.key(cmd.idempotencyKey), r, 86_400);
    return r;
  }
}
