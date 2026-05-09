import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ReserveOfferCodeCommand } from '../commands/reserve-code/reserve-code.command';
import { OFFER_REPOSITORY, OfferRepository } from '../../domain/offer/offer.repository';
import { domainEventsToOutbox } from '../mappers/domain-events-to-outbox.mapper';
import { CLOCK_PORT, ClockPort } from '../ports/clock.port';
import { OfferCodesPoolService } from '../../infrastructure/persistence/offer-codes-pool.service';
import { TypeOrmOfferRepository } from '../../infrastructure/repositories/typeorm-offer.repository';

@CommandHandler(ReserveOfferCodeCommand)
export class ReserveOfferCodeHandler implements ICommandHandler<ReserveOfferCodeCommand, string> {
  constructor(
    @Inject(OFFER_REPOSITORY) private readonly repo: OfferRepository,
    private readonly writer: TypeOrmOfferRepository,
    private readonly pool: OfferCodesPoolService,
    @InjectDataSource() private readonly ds: DataSource,
    @Inject(CLOCK_PORT) private readonly clock: ClockPort,
  ) {}

  async execute(cmd: ReserveOfferCodeCommand): Promise<string> {
    const offer = await this.repo.findById(cmd.offerId);
    if (!offer) throw new Error('offer_not_found');
    const now = this.clock.now();
    offer.markExpiredIfPast(now);

    if (offer.usesRelationalCodes) {
      let code: string | undefined;
      await this.ds.transaction(async m => {
        code = await this.pool.reserve(m, offer.id, cmd.sagaId, now);
        if (!code) {
          offer.markRelationallyDepleted();
          const ev = offer.pullEvents();
          await this.writer.saveWithManager(m, offer, domainEventsToOutbox(ev, offer, cmd.correlationId));
          return;
        }
        offer.applyExternalReservation(code, cmd.sagaId, now);
        const ev = offer.pullEvents();
        await this.writer.saveWithManager(m, offer, domainEventsToOutbox(ev, offer, cmd.correlationId));
      });
      if (!code) throw new Error('no available codes');
      return code;
    }

    const c = offer.reserveCode(cmd.sagaId, now);
    const ev = offer.pullEvents();
    await this.repo.save(offer, domainEventsToOutbox(ev, offer, cmd.correlationId));
    return c;
  }
}
