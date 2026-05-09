import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { DeleteOfferCommand } from '../commands/delete-offer/delete-offer.command';
import { OFFER_REPOSITORY, OfferRepository } from '../../domain/offer/offer.repository';
import { domainEventsToOutbox } from '../mappers/domain-events-to-outbox.mapper';

@CommandHandler(DeleteOfferCommand)
export class DeleteOfferHandler implements ICommandHandler<DeleteOfferCommand, void> {
  constructor(@Inject(OFFER_REPOSITORY) private readonly repo: OfferRepository) {}

  async execute(cmd: DeleteOfferCommand): Promise<void> {
    const offer = await this.repo.findById(cmd.offerId);
    if (!offer) return;
    offer.archive(cmd.reason);
    const ev = offer.pullEvents();
    await this.repo.save(offer, domainEventsToOutbox(ev, offer, cmd.correlationId));
  }
}
