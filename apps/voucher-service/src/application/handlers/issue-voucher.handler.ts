import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { v4 as uuid } from 'uuid';
import { IssueVoucherCommand } from '../commands/issue-voucher/issue-voucher.command';
import { VoucherAggregate } from '../../domain/voucher/entities/voucher.aggregate';
import { VoucherRepository, VOUCHER_REPOSITORY } from '../../domain/voucher/voucher.repository';
import { CLOCK_PORT, ClockPort } from '../ports/clock.port';
import { VoucherCodeGeneratorPort, VOUCHER_CODE_GENERATOR_PORT } from '../ports/voucher-code-generator.port';
import { voucherDomainEventsToOutbox } from '../mappers/voucher-domain-events-to-outbox.mapper';
import { VoucherDto } from '../dto/voucher.dto';
import { VoucherPresentationMapper } from '../mappers/voucher.presentation-mapper';

@CommandHandler(IssueVoucherCommand)
export class IssueVoucherHandler implements ICommandHandler<IssueVoucherCommand, VoucherDto> {
  constructor(
    @Inject(VOUCHER_REPOSITORY)
    private readonly repo: VoucherRepository,
    @Inject(CLOCK_PORT) private readonly clock: ClockPort,
    @Inject(VOUCHER_CODE_GENERATOR_PORT) private readonly codes: VoucherCodeGeneratorPort,
  ) {}

  async execute(cmd: IssueVoucherCommand): Promise<VoucherDto> {
    const now = this.clock.now();
    const code = cmd.code ?? this.codes.next();
    const v = VoucherAggregate.issue({
      id: cmd.voucherId ?? uuid(),
      retailerId: cmd.retailerId,
      clientId: cmd.clientId,
      code,
      valueMinor: cmd.valueMinor,
      currency: cmd.currency.toUpperCase(),
      expiresAt: new Date(Number(cmd.expiresAtUnix) * 1000),
      now,
    });
    const ev = v.pullEvents();
    await this.repo.save(v, voucherDomainEventsToOutbox(ev, v, cmd.correlationId));
    return VoucherPresentationMapper.toDto(v);
  }
}
