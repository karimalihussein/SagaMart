import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ReleaseOfferCodeCommand } from '../commands/release-code/release-code.command';
import { OFFER_REPOSITORY, OfferRepository } from '../../domain/offer/offer.repository';
import { domainEventsToOutbox } from '../mappers/domain-events-to-outbox.mapper';
import { OfferCodesPoolService } from '../../infrastructure/persistence/offer-codes-pool.service';
import { TypeOrmOfferRepository } from '../../infrastructure/repositories/typeorm-offer.repository';

@CommandHandler(ReleaseOfferCodeCommand)
export class ReleaseOfferCodeHandler implements ICommandHandler<ReleaseOfferCodeCommand, void> {
  constructor(
    @Inject(OFFER_REPOSITORY) private readonly repo: OfferRepository,
    private readonly writer: TypeOrmOfferRepository,
    private readonly pool: OfferCodesPoolService,
    @InjectDataSource() private readonly ds: DataSource,
  ) {}

  async execute(cmd: ReleaseOfferCodeCommand): Promise<void> {
    const offer = await this.repo.findById(cmd.offerId);
    if (!offer) return;

    if (offer.usesRelationalCodes) {
      await this.ds.transaction(async m => {
        await this.pool.release(m, cmd.offerId, cmd.code, cmd.sagaId);
        offer.releaseCode(cmd.code, cmd.sagaId);
        const ev = offer.pullEvents();
        if (ev.length) await this.writer.saveWithManager(m, offer, domainEventsToOutbox(ev, offer, cmd.correlationId));
      });
      return;
    }

    offer.releaseCode(cmd.code, cmd.sagaId);
    const ev = offer.pullEvents();
    if (ev.length) await this.repo.save(offer, domainEventsToOutbox(ev, offer, cmd.correlationId));
  }
}
