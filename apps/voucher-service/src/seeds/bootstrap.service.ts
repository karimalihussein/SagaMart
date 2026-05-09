import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { IssueVoucherCommand } from '../application/commands/issue-voucher/issue-voucher.command';
import { VOUCHER_SEED } from './seed-constants';

const FAR = Math.floor(Date.UTC(2080, 0, 1) / 1000);

@Injectable()
export class VoucherBootstrapService implements OnApplicationBootstrap {
  private readonly log = new Logger(VoucherBootstrapService.name);
  constructor(private readonly bus: CommandBus) {}

  async onApplicationBootstrap() {
    try {
      await this.bus.execute(
        new IssueVoucherCommand(
          VOUCHER_SEED.starbucks,
          VOUCHER_SEED.karimClient,
          1500n,
          'SAR',
          FAR,
          'bootstrap',
          VOUCHER_SEED.voucherId,
          VOUCHER_SEED.code,
        ),
      );
      this.log.log('bootstrap voucher issued');
    } catch {
      /** duplicate id on hot restart */
    }
  }
}
