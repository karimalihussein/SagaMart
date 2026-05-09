import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { UpdateOfferCommand } from '../commands/update-offer/update-offer.command';
import { OFFER_REPOSITORY, OfferRepository } from '../../domain/offer/offer.repository';
import { domainEventsToOutbox } from '../mappers/domain-events-to-outbox.mapper';

@CommandHandler(UpdateOfferCommand)
export class UpdateOfferHandler implements ICommandHandler<UpdateOfferCommand, void> {
  constructor(@Inject(OFFER_REPOSITORY) private readonly repo: OfferRepository) {}

  async execute(cmd: UpdateOfferCommand): Promise<void> {
    const offer = await this.repo.findById(cmd.offerId);
    if (!offer) return;
    if (cmd.title !== undefined) offer.updateTitle(cmd.title);
    if (cmd.description !== undefined) offer.updateDescription(cmd.description);
    const ev = offer.pullEvents();
    if (ev.length) await this.repo.save(offer, domainEventsToOutbox(ev, offer, cmd.correlationId));
  }
}
