import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { CreateOfferCommand } from '../application/commands/create-offer/create-offer.command';
import { SEED, slugId } from './seed-constants';

const FAR_EXPIRY_UNIX = Math.floor(Date.UTC(2080, 0, 1) / 1000);
const PAST_EXPIRY_UNIX = Math.floor(Date.UTC(2020, 0, 1) / 1000);

/** Deterministic interconnected catalog rooted at retailers already seeded upstream. */
@Injectable()
export class OfferBootstrapService implements OnApplicationBootstrap {
  private readonly log = new Logger(OfferBootstrapService.name);
  constructor(private readonly bus: CommandBus) {}

  async onApplicationBootstrap() {
    const commands: CreateOfferCommand[] = [
      new CreateOfferCommand(
        SEED.retailerIds.mcd,
        '50% OFF Burger',
        'Half price burgers',
        2000n,
        1000n,
        'SAR',
        3,
        FAR_EXPIRY_UNIX,
        SEED.offers.burger50,
        ['MCD-ABC-123', 'MCD-XYZ-777', 'MCD-999-001'],
        'bootstrap',
        hints('McDonalds'),
      ),
      new CreateOfferCommand(
        SEED.retailerIds.bk,
        'FREE Coke',
        'Medium meal add-on free Coke',
        500n,
        300n,
        'SAR',
        3,
        FAR_EXPIRY_UNIX,
        SEED.offers.freeCoke,
        ['BK-111-222', 'BK-222-333', 'BK-333-444'],
        'bootstrap',
        hints('Burger King'),
      ),
      new CreateOfferCommand(
        SEED.retailerIds.ph,
        'Buy 1 Get 1',
        'Pizza BOGO Tuesdays',
        8000n,
        3500n,
        'SAR',
        2,
        FAR_EXPIRY_UNIX,
        SEED.offers.bogo,
        ['PH-BOGO-001', 'PH-BOGO-002'],
        'bootstrap',
        hints('Pizza Hut'),
      ),
      new CreateOfferCommand(
        SEED.retailerIds.kfc,
        'FREE Fries',
        'Bucket combos include large fries gratis',
        1200n,
        650n,
        'SAR',
        5,
        FAR_EXPIRY_UNIX,
        SEED.offers.freeFries,
        ['KFC-FR-101', 'KFC-FR-102', 'KFC-FR-103', 'KFC-FR-104', 'KFC-FR-105'],
        'bootstrap',
        hints('KFC'),
      ),
      new CreateOfferCommand(
        SEED.retailerIds.mcd,
        'Expired Lesson Offer',
        'Demonstrates deterministic rejection paths',
        900n,
        100n,
        'SAR',
        1,
        PAST_EXPIRY_UNIX,
        SEED.offers.expiredLesson,
        ['MCD-BAD-TIME'],
        'bootstrap',
        hints('McDonalds'),
      ),
      new CreateOfferCommand(
        SEED.retailerIds.starbucks,
        'Tiny Latte Lesson',
        'Exactly one redemption slot for exhaustion demos',
        800n,
        200n,
        'SAR',
        1,
        FAR_EXPIRY_UNIX,
        SEED.offers.singleCodeLesson,
        ['SBX-LAST-999'],
        'bootstrap',
        hints('Starbucks'),
      ),
    ];

    let ok = 0;
    for (const cmd of commands) {
      try {
        await this.bus.execute(cmd);
        ok++;
      } catch {
        //
      }
    }
    if (process.env.SEED_LARGE_DATA === 'true') {
      for (let o = 0; o < 114; o++) {
        const rid = slugId('retailer', `lab-${o % 995}`);
        const codes = Array.from({ length: 100 }, (_, j) => `LAB-${o}-${String(j).padStart(4, '0')}`);
        try {
          await this.bus.execute(
            new CreateOfferCommand(
              rid,
              `Lab Offer ${o}`,
              `Synthetic bulk catalog row ${o}`,
              5000n + BigInt(o % 500),
              1500n + BigInt(o % 200),
              'SAR',
              100,
              FAR_EXPIRY_UNIX,
              slugId('offer', `lab-${o}`),
              codes,
              'bootstrap-bulk',
              {
                retailerName: `Lab Retailer ${o % 995}`,
                categoryNames: ['Fast Food', 'Grocery'],
                tagNames: ['popular', 'delivery'],
              },
            ),
          );
          ok++;
        } catch {
          //
        }
      }
    }
    this.log.log(`bootstrap offers processed=${ok} (canonical + optional bulk)`);
  }
}

function hints(name: string) {
  const categoryNames =
    name === 'Starbucks' ? ['Coffee'] : ['Fast Food', ...(name === 'McDonalds' ? ['Desserts'] : [])];
  const tagNames = ['popular', ...(name.includes('Lesson') ? [] : ['trending'])];
  return { retailerName: name, categoryNames, tagNames };
}
