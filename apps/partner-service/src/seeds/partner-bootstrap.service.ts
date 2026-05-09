import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PartnerService } from '../partners/partner.service';
import { v5 as uuidv5 } from 'uuid';

const NS = 'f47ac10b-58cc-4372-a567-0e02b2c3d482';
const pid = (key: string) => uuidv5(`partner:${key}`, NS);

@Injectable()
export class PartnerBootstrapService implements OnApplicationBootstrap {
  private readonly log = new Logger(PartnerBootstrapService.name);

  constructor(private readonly partners: PartnerService) {}

  async onApplicationBootstrap() {
    const defs: Array<{ key: string; name: string }> = [
      { key: 'amazon', name: 'Amazon' },
      { key: 'noon', name: 'Noon' },
      { key: 'talabat', name: 'Talabat' },
      { key: 'hungerstation', name: 'HungerStation' },
      { key: 'carrefour', name: 'Carrefour' },
      { key: 'jarir', name: 'Jarir' },
      { key: 'stc', name: 'STC' },
      { key: 'alshaya', name: 'Alshaya' },
      { key: 'americana', name: 'Americana' },
      { key: 'panda', name: 'Panda Retail' },
    ];
    for (const d of defs) {
      this.partners.ensure(pid(d.key), d.name);
    }
    this.log.log(`partner bootstrap (${defs.length} partners)`);
  }
}
