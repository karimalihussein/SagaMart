import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { v4 as uuid } from 'uuid';
import { CreateOfferCommand } from '../commands/create-offer/create-offer.command';
import { OfferDto } from '../dto/offer.dto';
import { OfferMapper } from '../mappers/offer.mapper';
import { domainEventsToOutbox } from '../mappers/domain-events-to-outbox.mapper';
import { OFFER_REPOSITORY, OfferRepository } from '../../domain/offer/offer.repository';
import { OfferAggregate } from '../../domain/offer/entities/offer.aggregate';
import { Money } from '../../domain/offer/value-objects/money.vo';
import { CLOCK_PORT, ClockPort } from '../ports/clock.port';
import { CODE_GENERATOR_PORT, CodeGeneratorPort } from '../ports/code-generator.port';

@CommandHandler(CreateOfferCommand)
export class CreateOfferHandler implements ICommandHandler<CreateOfferCommand, OfferDto> {
  constructor(
    @Inject(OFFER_REPOSITORY) private readonly repo: OfferRepository,
    @Inject(CLOCK_PORT) private readonly clock: ClockPort,
    @Inject(CODE_GENERATOR_PORT) private readonly codes: CodeGeneratorPort,
  ) {}

  async execute(cmd: CreateOfferCommand): Promise<OfferDto> {
    const id = cmd.offerId ?? uuid();
    const now = this.clock.now();
    const expiresAt = new Date(Number(cmd.expiresAtUnix) * 1000);

    const outboxHint = cmd.searchHints
      ? {
          actorUserId: undefined,
          offerCreatedSearchHints: {
            retailerName: cmd.searchHints.retailerName,
            categoryNames: cmd.searchHints.categoryNames,
            tagNames: cmd.searchHints.tagNames,
          },
        }
      : undefined;

    const offer = OfferAggregate.create({
      id,
      retailerId: cmd.retailerId,
      title: cmd.title,
      description: cmd.description,
      price: Money.of(cmd.priceMinor, cmd.currency),
      discount: Money.of(cmd.discountMinor, cmd.currency),
      totalCodes: cmd.totalCodes,
      expiresAt,
      now,
      codeFactory: () => this.codes.next(),
      explicitCodes: cmd.explicitCodes,
    });
    const ev = offer.pullEvents();
    await this.repo.save(offer, domainEventsToOutbox(ev, offer, cmd.correlationId, outboxHint));
    return OfferMapper.toDto(offer);
  }
}
