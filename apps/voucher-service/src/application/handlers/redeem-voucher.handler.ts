import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { RedeemVoucherCommand } from '../commands/redeem-voucher/redeem-voucher.command';
import { VoucherRedemptionOrchestrator } from '../orchestrators/voucher-redemption.orchestrator';
import type { RedeemVoucherOutcome } from '../orchestrators/voucher-redemption.orchestrator';

@CommandHandler(RedeemVoucherCommand)
export class RedeemVoucherHandler implements ICommandHandler<RedeemVoucherCommand, RedeemVoucherOutcome> {
  constructor(private readonly orchestrator: VoucherRedemptionOrchestrator) {}

  execute(cmd: RedeemVoucherCommand): Promise<RedeemVoucherOutcome> {
    return this.orchestrator.execute(cmd);
  }
}
