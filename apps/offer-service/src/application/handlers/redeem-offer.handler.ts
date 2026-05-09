import { CommandHandler, EventBus, ICommandHandler } from '@nestjs/cqrs';
import { RedeemOfferCommand } from '../commands/redeem-offer/redeem-offer.command';
import { RedeemOfferResultDto } from '../dto/redeem-offer-result.dto';
import { RedemptionOrchestrator } from '../orchestrators/redemption.orchestrator';
import { OfferRedemptionCompletedIntegrationEvent } from '../integration-events/offer-redemption-completed.integration-event';

@CommandHandler(RedeemOfferCommand)
export class RedeemOfferHandler implements ICommandHandler<RedeemOfferCommand, RedeemOfferResultDto> {
  constructor(
    private readonly orchestrator: RedemptionOrchestrator,
    private readonly eventBus: EventBus,
  ) {}

  async execute(cmd: RedeemOfferCommand): Promise<RedeemOfferResultDto> {
    const result = await this.orchestrator.execute(cmd);
    if (result.status === 'SUCCESS') {
      this.eventBus.publish(
        new OfferRedemptionCompletedIntegrationEvent(
          result.redemptionId,
          cmd.offerId,
          cmd.clientId,
          result.offerCode,
          cmd.correlationId,
          result.transactionId,
        ),
      );
    }
    return result;
  }
}
