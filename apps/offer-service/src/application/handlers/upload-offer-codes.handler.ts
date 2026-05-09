import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { UploadOfferCodesCommand } from '../commands/upload-offer-codes/upload-offer-codes.command';
import { OFFER_REPOSITORY, OfferRepository } from '../../domain/offer/offer.repository';
import { domainEventsToOutbox } from '../mappers/domain-events-to-outbox.mapper';

@CommandHandler(UploadOfferCodesCommand)
export class UploadOfferCodesHandler implements ICommandHandler<UploadOfferCodesCommand, void> {
  constructor(@Inject(OFFER_REPOSITORY) private readonly repo: OfferRepository) {}

  async execute(cmd: UploadOfferCodesCommand): Promise<void> {
    const offer = await this.repo.findById(cmd.offerId);
    if (!offer) return;
    offer.uploadAdditionalCodes(cmd.codes);
    const ev = offer.pullEvents();
    await this.repo.save(offer, domainEventsToOutbox(ev, offer, cmd.correlationId));
  }
}
