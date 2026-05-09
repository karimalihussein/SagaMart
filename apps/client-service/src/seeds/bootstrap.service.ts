import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ClientService } from '../clients/client.service';
import { TransactionService } from '../transactions/transaction.service';
import { SEED_IDS } from './seed-constants';

@Injectable()
export class ClientBootstrapService implements OnApplicationBootstrap {
  private readonly log = new Logger(ClientBootstrapService.name);

  constructor(
    private readonly clients: ClientService,
    private readonly txs: TransactionService,
  ) {}

  async onApplicationBootstrap() {
    const graph = [
      { cid: SEED_IDS.clients.karim, uid: SEED_IDS.users.karim, name: 'Karim' },
      { cid: SEED_IDS.clients.ahmed, uid: SEED_IDS.users.ahmed, name: 'Ahmed' },
      { cid: SEED_IDS.clients.sara, uid: SEED_IDS.users.sara, name: 'Sara' },
      { cid: SEED_IDS.clients.mona, uid: SEED_IDS.users.mona, name: 'Mona' },
    ];
    for (const row of graph) {
      const c = await this.clients.create(row.uid, row.name, row.cid);
      this.log.log(`bootstrap client ${c.id}`);
    }
    try {
      await this.txs.record({
        clientId: SEED_IDS.clients.karim,
        type: 'OFFER_REDEMPTION',
        referenceId: 'seed-demo-offer',
        amountMinor: 500,
        currency: 'SAR',
        idempotencyKey: 'bootstrap-demo-tx',
      });
    } catch {
      //
    }
    if (process.env.SEED_LARGE_DATA === 'true') {
      for (let i = 0; i < 500; i++) {
        try {
          await this.txs.record({
            clientId: SEED_IDS.clients.karim,
            type: 'OFFER_REDEMPTION',
            referenceId: `seed-bulk-ref-${i}`,
            amountMinor: 100 + (i % 50),
            currency: 'SAR',
            idempotencyKey: `bootstrap-bulk-tx-${i}`,
          });
        } catch {
          //
        }
      }
    }
  }
}
