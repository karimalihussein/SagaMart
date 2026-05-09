#!/usr/bin/env npx tsx
/**
 * SagaMart enterprise-ish seed orchestrator (bulk Postgres + optional ES / Redis / Rabbit).
 *
 * Usage:
 *   npm run seed -- --profile=small
 *   npm run seed -- --profile=enterprise --reset
 *   npm run seed -- --profile=medium --partial=transactions
 *
 * Env:
 *   SEED_PG_HOST (default localhost)  SEED_PG_PORT (default 15432)
 *   REDIS_URL, ELASTIC_URL, RABBIT_URL — optional integrations
 */
import { Client } from 'pg';
import { v4 as rngUuid } from 'uuid';
import { Client as EsClient } from '@elastic/elasticsearch';
import Redis from 'ioredis';
import amqp from 'amqplib';
import { SCALE_PROFILES, type ScaleProfileName } from './profiles';
import {
  CATEGORY_SLUGS,
  KNOWN_PARTNERS,
  TAG_SLUGS,
  slugId,
} from './deterministic';
import {
  MENA_CITIES,
  GLOBAL_BRAND_PREFIXES,
  LOCAL_CONCEPT_SUFFIXES,
  OFFER_TITLE_TEMPLATES,
  MENU_ITEMS,
} from './datasets/catalog';
function arg(name: string): string | undefined {
  const p = process.argv.find(a => a.startsWith(`${name}=`));
  return p?.split('=').slice(1).join('=');
}

function has(flag: string) {
  return process.argv.includes(flag);
}

function connect(db: string) {
  const host = process.env.SEED_PG_HOST ?? 'localhost';
  const port = Number(process.env.SEED_PG_PORT ?? '15432');
  return new Client({
    connectionString: `postgres://sagamart:sagamart@${host}:${port}/${db}`,
  });
}

async function chunkedInsert(
  client: Client,
  chunkSize: number,
  rows: unknown[][],
  sqlHead: string,
): Promise<void> {
  for (let i = 0; i < rows.length; i += chunkSize) {
    const slice = rows.slice(i, i + chunkSize);
    const vals: string[] = [];
    const params: unknown[] = [];
    slice.forEach((r, ri) => {
      const placeholders = r.map((_, ci) => `$${ri * r.length + ci + 1}`).join(',');
      vals.push(`(${placeholders})`);
      params.push(...r);
    });
    await client.query(`${sqlHead} VALUES ${vals.join(',')}`, params);
  }
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randFrom(seed: number) {
  return Math.abs((Math.sin(seed) * 43758.5453) % 1);
}

async function fetchOfferReferences(limit = 5000): Promise<string[]> {
  const o = await connect('offer');
  await o.connect();
  try {
    const rel = await o.query<{ id: string }>(
      `SELECT id FROM offers WHERE snapshot->>'codeStorage'=$1 ORDER BY id ASC LIMIT $2`,
      ['relational', limit],
    );
    if (rel.rows.length >= 40) return rel.rows.map(r => r.id);
    const anyoff = await o.query<{ id: string }>(`SELECT id FROM offers ORDER BY id ASC LIMIT $1`, [
      Math.min(512, limit),
    ]);
    return anyoff.rows.map(r => r.id);
  } finally {
    await o.end();
  }
}

async function truncateAll(reset: boolean) {
  if (!reset) return;
  const retailer = await connect('retailer');
  const offer = await connect('offer');
  const clientPg = await connect('client');
  const activity = await connect('activity');
  const voucher = await connect('voucher');
  for (const c of [retailer, offer, clientPg, activity, voucher]) await c.connect();
  await voucher.query(`TRUNCATE vouchers RESTART IDENTITY CASCADE`);
  await retailer.query(`TRUNCATE retailer_locations RESTART IDENTITY CASCADE`);
  await retailer.query(`TRUNCATE retailers RESTART IDENTITY CASCADE`);
  await activity.query(`TRUNCATE activity_log RESTART IDENTITY CASCADE`);
  await clientPg.query(`TRUNCATE client_transactions RESTART IDENTITY CASCADE`);
  await clientPg.query(`TRUNCATE clients RESTART IDENTITY CASCADE`);
  await offer.query(`TRUNCATE outbox RESTART IDENTITY CASCADE`);
  await offer.query(`TRUNCATE redemptions RESTART IDENTITY CASCADE`);
  await offer.query(`TRUNCATE offer_codes RESTART IDENTITY CASCADE`);
  await offer.query(`TRUNCATE offers RESTART IDENTITY CASCADE`);
  for (const c of [retailer, offer, clientPg, activity, voucher]) await c.end();
  // oxlint-ignore-next-line no-console -- CLI tool
  console.log('[seed] truncated retailer, offer, client, activity, voucher databases');
}

function demoOffersSql(): Array<{ id: string; retailerId: string; snapshot: object }> {
  const FAR = Date.UTC(2080, 0, 1);
  const PAST = Date.UTC(2020, 0, 1);
  const rid = slugId('retailer', 'mcd');
  const bk = slugId('retailer', 'bk');
  const ph = slugId('retailer', 'ph');
  const kfc = slugId('retailer', 'kfc');
  const sb = slugId('retailer', 'starbucks');
  type C = {
    code: string;
    status: string;
    reservedBy: null;
    reservedAt: null;
    redeemedBy: null;
    redeemedAt: null;
  };
  const code = (c: string): C => ({
    code: c,
    status: 'AVAILABLE',
    reservedBy: null,
    reservedAt: null,
    redeemedBy: null,
    redeemedAt: null,
  });

  const base = (partial: Partial<{ id: string; retailerId: string; snapshot: object }>) => ({
    id: partial.id!,
    retailerId: partial.retailerId!,
    snapshot: partial.snapshot!,
  });

  return [
    base({
      id: slugId('offer', 'burger50'),
      retailerId: rid,
      snapshot: {
        id: slugId('offer', 'burger50'),
        retailerId: rid,
        title: '50% OFF Burger',
        description: 'Half price burgers',
        priceMinor: 2000,
        discountMinor: 1000,
        currency: 'SAR',
        status: 'ACTIVE',
        expiresAtMs: FAR,
        createdAtMs: Date.UTC(2024, 0, 1),
        codes: [code('MCD-ABC-123'), code('MCD-XYZ-777'), code('MCD-999-001')],
      },
    }),
    base({
      id: slugId('offer', 'freeCoke'),
      retailerId: bk,
      snapshot: {
        id: slugId('offer', 'freeCoke'),
        retailerId: bk,
        title: 'FREE Coke',
        description: 'Medium meal add-on free Coke',
        priceMinor: 500,
        discountMinor: 300,
        currency: 'SAR',
        status: 'ACTIVE',
        expiresAtMs: FAR,
        createdAtMs: Date.UTC(2024, 0, 1),
        codes: [code('BK-111-222'), code('BK-222-333'), code('BK-333-444')],
      },
    }),
    base({
      id: slugId('offer', 'bogo'),
      retailerId: ph,
      snapshot: {
        id: slugId('offer', 'bogo'),
        retailerId: ph,
        title: 'Buy 1 Get 1',
        description: 'Pizza BOGO Tuesdays',
        priceMinor: 8000,
        discountMinor: 3500,
        currency: 'SAR',
        status: 'ACTIVE',
        expiresAtMs: FAR,
        createdAtMs: Date.UTC(2024, 0, 1),
        codes: [code('PH-BOGO-001'), code('PH-BOGO-002')],
      },
    }),
    base({
      id: slugId('offer', 'freeFries'),
      retailerId: kfc,
      snapshot: {
        id: slugId('offer', 'freeFries'),
        retailerId: kfc,
        title: 'FREE Fries',
        description: 'Bucket combos include large fries gratis',
        priceMinor: 1200,
        discountMinor: 650,
        currency: 'SAR',
        status: 'ACTIVE',
        expiresAtMs: FAR,
        createdAtMs: Date.UTC(2024, 0, 1),
        codes: [code('KFC-FR-101'), code('KFC-FR-102'), code('KFC-FR-103'), code('KFC-FR-104'), code('KFC-FR-105')],
      },
    }),
    base({
      id: slugId('offer', 'expiredLesson'),
      retailerId: rid,
      snapshot: {
        id: slugId('offer', 'expiredLesson'),
        retailerId: rid,
        title: 'Expired Lesson Offer',
        description: 'Demonstrates deterministic rejection paths',
        priceMinor: 900,
        discountMinor: 100,
        currency: 'SAR',
        status: 'EXPIRED',
        expiresAtMs: PAST,
        createdAtMs: Date.UTC(2019, 0, 1),
        codes: [code('MCD-BAD-TIME')],
      },
    }),
    base({
      id: slugId('offer', 'singleCodeLesson'),
      retailerId: sb,
      snapshot: {
        id: slugId('offer', 'singleCodeLesson'),
        retailerId: sb,
        title: 'Tiny Latte Lesson',
        description: 'Exactly one redemption slot for exhaustion demos',
        priceMinor: 800,
        discountMinor: 200,
        currency: 'SAR',
        status: 'ACTIVE',
        expiresAtMs: FAR,
        createdAtMs: Date.UTC(2024, 0, 1),
        codes: [code('SBX-LAST-999')],
      },
    }),
  ];
}

async function seedRetailersAndLocations(profileName: ScaleProfileName, partial?: string) {
  if (partial && !['retailers', 'all'].includes(partial)) return;
  const profile = SCALE_PROFILES[profileName];
  const client = await connect('retailer');
  await client.connect();

  const rand = mulberry32(42);
  const retailerRows: unknown[][] = [];
  const locationRows: unknown[][] = [];

  /** Always ensure canonical ME demo merchants exist before synthetic tail. */
  const demoRetailers: Array<[string, string, string]> = [
    ['mcd', 'McDonalds', 'amazon'],
    ['bk', 'Burger King', 'noon'],
    ['ph', 'Pizza Hut', 'talabat'],
    ['kfc', 'KFC', 'amazon'],
    ['starbucks', 'Starbucks', 'noon'],
  ];
  for (const [key, nm, pk] of demoRetailers) {
    const id = slugId('retailer', key);
    const pid = slugId('partner', pk as (typeof KNOWN_PARTNERS)[number]);
    const cats =
      nm === 'Starbucks'
        ? [slugId('category', CATEGORY_SLUGS[1])]
        : nm === 'McDonalds'
          ? [slugId('category', CATEGORY_SLUGS[0]), slugId('category', 'desserts')]
          : [slugId('category', CATEGORY_SLUGS[0])];
    const tags = [slugId('tag', 'popular'), slugId('tag', TAG_SLUGS[rand() > 0.5 ? 0 : 2])];
    retailerRows.push([id, nm, pid, cats, tags]);
  }

  const baseCount = retailerRows.length;
  for (let i = baseCount; i < profile.retailers; i++) {
    const concept = GLOBAL_BRAND_PREFIXES[i % GLOBAL_BRAND_PREFIXES.length];
    const suffix = LOCAL_CONCEPT_SUFFIXES[(i >> 3) % LOCAL_CONCEPT_SUFFIXES.length];
    const nm = `${concept} · ${suffix} #${i}`;
    const id = slugId('retailer', `synth-${i}`);
    const pk = KNOWN_PARTNERS[i % KNOWN_PARTNERS.length];
    const pid = slugId('partner', pk);
    const c1 = CATEGORY_SLUGS[(i >> 2) % CATEGORY_SLUGS.length];
    const c2 = CATEGORY_SLUGS[(i >> 5) % CATEGORY_SLUGS.length];
    const cats = Array.from(new Set([slugId('category', c1), slugId('category', c2)]));
    const t1 = TAG_SLUGS[(i >> 4) % TAG_SLUGS.length];
    const t2 = TAG_SLUGS[(i >> 1) % TAG_SLUGS.length];
    const tags = Array.from(new Set([slugId('tag', t1), slugId('tag', t2)]));
    retailerRows.push([id, nm, pid, cats, tags]);
  }

  const locCountTarget = Math.max(profile.retailers * 4, Math.floor(profile.retailers * 3.5));
  for (let r = 0; r < retailerRows.length; r++) {
    const id = retailerRows[r]![0] as string;
    const slots =
      Math.min(
        profile.locationsPerRetailerMax,
        Math.max(profile.locationsPerRetailerMin, 1 + Math.floor(rand() * (profile.locationsPerRetailerMax + 1))),
      ) ?? 2;
    for (let li = 0; li < slots; li++) {
      const geo = MENA_CITIES[(r + li) % MENA_CITIES.length]!;
      const jitterLat = geo.lat + (rand() - 0.5) * 0.02;
      const jitterLng = geo.lng + (rand() - 0.5) * 0.02;
      locationRows.push([rngUuid(), id, `${retailerRows[r]![1]} ${geo.city} Branch`, geo.city, geo.country, jitterLat, jitterLng]);
    }
  }

  /** Pad until ~ target locations for profile scale */
  while (locationRows.length < Math.min(profile.retailers * 10, locCountTarget) && retailerRows.length > 0) {
    const rr = retailerRows[(locationRows.length + 31) % retailerRows.length]!;
    const id = rr[0] as string;
    const geo = MENA_CITIES[locationRows.length % MENA_CITIES.length]!;
    locationRows.push([rngUuid(), id, `${rr[1]} pop-up hub`, geo.city, geo.country, geo.lat + 1e-3, geo.lng + 1e-3]);
  }

  await chunkedInsert(
    client,
    profile.pgChunkSize,
    retailerRows,
    `INSERT INTO retailers (id, name, business_partner_id, category_ids, tag_ids) `,
  );

  await chunkedInsert(
    client,
    Math.max(profile.pgChunkSize * 5, 2000),
    locationRows,
    `INSERT INTO retailer_locations (id, retailer_id, address, city, country_code, lat, lng) `,
  );

  await client.end();
  console.log('[seed] retailers', retailerRows.length, 'locations', locationRows.length);
}

async function seedDemoOffersPg(partial?: string) {
  if (partial && partial !== 'all' && partial !== 'offers') return;
  const offerPg = await connect('offer');
  await offerPg.connect();
  const demos = demoOffersSql();
  for (const d of demos) {
    await offerPg.query(`INSERT INTO offers (id, retailer_id, snapshot) VALUES ($1,$2,$3::jsonb)`, [
      d.id,
      d.retailerId,
      JSON.stringify(d.snapshot),
    ]);
  }
  await offerPg.end();
  console.log('[seed] embedded demo offers', demos.length);
}

async function seedRelationalOffersAndCodes(profileName: ScaleProfileName, partial?: string) {
  if (partial && partial !== 'all' && partial !== 'offers' && partial !== 'codes') return;
  const profile = SCALE_PROFILES[profileName];
  const offerPg = await connect('offer');
  const retailPg = await connect('retailer');
  await offerPg.connect();
  await retailPg.connect();

  const retailers = (
    await retailPg.query<{ id: string; name: string; category_ids: string[] }>(
      `SELECT id, name, category_ids FROM retailers ORDER BY id ASC`,
    )
  ).rows;
  await retailPg.end();

  if (!retailers.length) {
    console.warn('[seed] skip relational offers — no retailers');
    await offerPg.end();
    return;
  }

  const demoIds = new Set(demoOffersSql().map(o => o.id));
  let created = 0;
  while (created < profile.offersRelational) {
    const idx = retailers.length <= 10 ? Math.min(created, retailers.length - 1) : 10 + (created % Math.max(retailers.length - 10, 1));
    const r = retailers[Math.abs(idx)]!;
    const offerId = slugId('offer', `rel:${profileName}:${created}`);
    if (demoIds.has(offerId)) continue;
    const titleTpl = OFFER_TITLE_TEMPLATES[created % OFFER_TITLE_TEMPLATES.length];
    const item = MENU_ITEMS[created % MENU_ITEMS.length];
    const title = titleTpl!.replace('{item}', item!);
    const desc = `${title}. Regional marketplace projection — SKU pool ${profile.codesPerOffer.toLocaleString()} codes`;
    const nowMs = Date.now();
    const expMs = Date.UTC(2095, created % 12, ((created % 27) || 1) + 1);
    const retailerNameStem = String(r.name).replace(/[^a-z]/gi, '').slice(0, 12) || `R${created}`;

    const total = profile.codesPerOffer;
    const reserved = Math.max(0, Math.floor(total * profile.reservedCodeRatio));
    const redeemed = Math.max(0, Math.floor(total * profile.redeemedCodeRatio));
    const avail = Math.max(0, total - redeemed - reserved);

    const snapshot = {
      id: offerId,
      retailerId: r.id,
      title,
      description: desc,
      priceMinor: 1000 + (created % 10) * 250,
      discountMinor: 100 + created * 17,
      currency: 'SAR',
      status: 'ACTIVE',
      expiresAtMs: expMs,
      createdAtMs: nowMs,
      codeStorage: 'relational',
      relationalTotalCodes: total,
      relationalAvailableCodes: avail,
      codes: [],
    };

    await offerPg.query(`INSERT INTO offers (id, retailer_id, snapshot) VALUES ($1,$2,$3::jsonb)`, [
      offerId,
      r.id,
      JSON.stringify(snapshot),
    ]);

    const codeChunk: unknown[][] = [];
    for (let c = 0; c < total; c++) {
      const codeStr = makeOfferCode(retailerNameStem, created, c);
      let status = 'AVAILABLE';
      let rb: string | null = null;
      let ra: Date | null = null;
      let db: string | null = null;
      let rdx: Date | null = null;
      if (c < redeemed) {
        status = 'REDEEMED';
        rb = slugId('saga', `s-${offerId}:${c}`);
        ra = new Date(nowMs - 86400000);
        db = slugId('client', `sim-${c % Math.max(profile.clients, 10)}`);
        rdx = new Date(nowMs - 3600000 + c * 10);
      } else if (c < redeemed + reserved) {
        status = 'RESERVED';
        rb = slugId('saga', `pending-${offerId}:${c}`);
        ra = new Date(nowMs - 120000 + c * 7);
      }
      codeChunk.push([offerId, codeStr, status, rb, ra, db, rdx]);
      if (codeChunk.length >= profile.pgChunkSize) {
        await chunkedInsert(
          offerPg,
          profile.pgChunkSize,
          codeChunk.splice(0),
          `INSERT INTO offer_codes (offer_id, code, status, reserved_by, reserved_at, redeemed_by, redeemed_at) `,
        );
      }

      /** Occasional outbox-compatible synthetic activity via SQL would need outbox inserts — omit for throughput */
    }

    if (codeChunk.length) {
      await chunkedInsert(
        offerPg,
        profile.pgChunkSize,
        codeChunk,
        `INSERT INTO offer_codes (offer_id, code, status, reserved_by, reserved_at, redeemed_by, redeemed_at) `,
      );
    }

    created++;
  }

  await offerPg.end();
  console.log('[seed] relational offers', profile.offersRelational, 'codes per offer ~=', profile.codesPerOffer);
}

async function bulkIndexOffers(profileName: ScaleProfileName) {
  const url = process.env.ELASTIC_URL ?? process.env.SEED_ELASTIC_URL;
  if (!url) return console.log('[seed] elasticsearch skipped (no ELASTIC_URL)');
  const es = new EsClient({ node: url });
  const offerPg = await connect('offer');
  await offerPg.connect();
  const rows = (await offerPg.query(`SELECT id, retailer_id, snapshot FROM offers ORDER BY id ASC`)).rows as Array<{
    id: string;
    retailer_id: string;
    snapshot: Record<string, any>;
  }>;
  await offerPg.end();
  const retailPg = await connect('retailer');
  await retailPg.connect();
  const rmap = new Map<string, string>();
  for (const r of (await retailPg.query<{ id: string; name: string }>(`SELECT id,name FROM retailers`)).rows)
    rmap.set(r.id, r.name);

  /** Ensure index mirrors search-service projector — create only if missing (safe re-runs). */
  const ixExists = Boolean(await es.indices.exists({ index: 'offers' }).catch(() => false));
  if (!ixExists) {
    await es.indices.create({
      index: 'offers',
      mappings: {
        properties: {
          id: { type: 'keyword' },
          title: { type: 'text', fields: { suggest: { type: 'completion' } } },
          description: { type: 'text' },
          retailerId: { type: 'keyword' },
          retailerName: { type: 'text', fields: { keyword: { type: 'keyword' } } },
          categoryNames: { type: 'keyword' },
          tagNames: { type: 'keyword' },
          priceMinor: { type: 'long' },
          currency: { type: 'keyword' },
          status: { type: 'keyword' },
          expiresAt: { type: 'date' },
          remainingCodes: { type: 'integer' },
          totalCodes: { type: 'integer' },
          rankScore: { type: 'double' },
          geoPoints: { type: 'geo_point' },
        },
      },
    });
  }

  const batchSize = SCALE_PROFILES[profileName].elasticsearchBatchSize;
  let buf: Record<string, unknown>[] = [];

  /** Helper: centroid over retailer geo from retailer DB via quick query */
  const client = await connect('retailer');
  await client.connect();
  const geoByRetailer = new Map<string, { lat: number; lng: number }[]>();
  const locs = (await client.query(`SELECT retailer_id, lat, lng FROM retailer_locations`)).rows as Array<{
    retailer_id: string;
    lat: number;
    lng: number;
  }>;
  await client.end();
  for (const l of locs) {
    const arr = geoByRetailer.get(l.retailer_id) ?? [];
    arr.push({ lat: l.lat, lng: l.lng });
    geoByRetailer.set(l.retailer_id, arr);
  }

  const flush = async () => {
    if (!buf.length) return;
    const body: object[] = [];
    for (const doc of buf) {
      body.push({ index: { _index: 'offers', _id: String((doc as { id: string }).id) } });
      body.push(doc);
    }
    await es.bulk({ body, refresh: false });
    buf = [];
  };

  for (const row of rows) {
    const s = row.snapshot as Record<string, any>;
    const retailerName = rmap.get(row.retailer_id) ?? '';
    const total =
      typeof s.relationalTotalCodes === 'number' ? Number(s.relationalTotalCodes) : Array.isArray(s.codes) ? s.codes.length : 0;
    const remaining =
      typeof s.relationalAvailableCodes === 'number'
        ? Number(s.relationalAvailableCodes)
        : Array.isArray(s.codes)
          ? s.codes.filter((c: any) => c.status === 'AVAILABLE').length
          : 0;
    const gps = geoByRetailer.get(row.retailer_id) ?? [];
    const doc = {
      id: row.id,
      title: s.title ?? '',
      description: s.description ?? '',
      retailerId: row.retailer_id,
      retailerName,
      categoryNames:
        retailerName.includes('Coffee') || retailerName.includes('Starbucks')
          ? ['Coffee']
          : retailerName.includes('Fashion')
            ? ['Fashion']
            : ['Fast Food'],
      tagNames:
        retailerName.includes('Mega') ? ['premium'] : ['popular', ...(remaining % 2 ? ['delivery'] : ['cashback'])],
      priceMinor: Number(s.priceMinor ?? 0),
      currency: String(s.currency ?? 'SAR'),
      status: String(s.status ?? 'ACTIVE'),
      expiresAt: new Date(Number(s.expiresAtMs ?? Date.now())).toISOString(),
      remainingCodes: remaining,
      totalCodes: total,
      rankScore: Math.min(1, remaining / Math.max(total, 1)) + Number(s.priceMinor ?? 0) / 100000,
      geoPoints: gps.slice(0, 50).length ? gps.slice(0, 50).map(g => ({ lat: g.lat, lon: g.lng })) : [{ lat: 25.2048, lon: 55.2708 }],
    };
    buf.push(doc);
    if (buf.length >= batchSize) await flush();
  }
  await flush();
  console.log('[seed] elasticsearch bulk indexed', rows.length);
}

async function redisWarm(profileName: ScaleProfileName) {
  const url = process.env.REDIS_URL ?? process.env.SEED_REDIS_URL;
  if (!url) return console.log('[seed] redis skipped (no REDIS_URL)');
  const redis = new Redis(url);

  await redis.set(`seed:${profileName}:started_at`, new Date().toISOString());

  /** Hot-offer placeholders + counter simulation */
  const offerPg = await connect('offer');
  await offerPg.connect();
  const sample = (
    await offerPg.query<{ id: string }>(`SELECT id FROM offers WHERE snapshot->>'codeStorage' = 'relational' LIMIT 120`)
  ).rows;
  await offerPg.end();

  let pipe = redis.pipeline();
  sample.forEach((o, idx) => {
    pipe.set(`offer:hot:${o.id}`, '1', 'EX', 3600 + idx * 7);
    pipe.incr(`offer:${o.id}:redemptions_total`);
    if (idx % 15 === 0) pipe.lpush(`rate:burst:${slugId('tenant', `${idx}`)}`, String(Date.now()));
  });
  await pipe.exec();
  await redis.quit();

  console.log('[seed] redis pipelines written for relational offers=', sample.length);
}

async function rabbitFanoutSmoke(profileName: ScaleProfileName) {
  const url = process.env.RABBIT_URL ?? process.env.SEED_RABBIT_URL ?? 'amqp://sagamart:sagamart@localhost:5672/';
  try {
    const conn = await amqp.connect(url);
    const ch = await conn.createChannel();
    await ch.assertExchange('sagamart.events', 'topic', { durable: true });

    const offerPg = await connect('offer');
    await offerPg.connect();
    const rows = (
      await offerPg.query<{ id: string; retailer_id: string; snapshot: any }>(
        `SELECT id, retailer_id, snapshot FROM offers WHERE snapshot->>'codeStorage' = 'relational' LIMIT 512`,
      )
    ).rows;
    await offerPg.end();

    const batchSize = SCALE_PROFILES[profileName].rabbitBatchSize;
    let i = 0;
    for (const row of rows) {
      const s = row.snapshot;
      const envelope = Buffer.from(
        JSON.stringify({
          correlationId: `seed-${slugId('corr', `${row.id}:created`)}`,
          actorId: 'seed-cli',
          offerId: row.id,
          retailerId: row.retailer_id,
          retailerName: s.title,
          entityId: row.id,
          event: 'OfferCreated',
          title: s.title,
        }),
      );
      ch.publish('sagamart.events', 'offer.created', envelope, {
        persistent: true,
        headers: { 'x-correlation-id': `seed:${row.id}` },
      });

      /** OfferCodeUploaded shorthand */
      if (s.relationalTotalCodes) {
        ch.publish(
          'sagamart.events',
          'offer.codes.uploaded',
          Buffer.from(JSON.stringify({ offerId: row.id, entityId: row.id, uploadCount: s.relationalTotalCodes })),
          { persistent: true },
        );
      }

      /** RetailerIndexed / OfferIndexed pings */
      ch.publish(
        'sagamart.events',
        'offer.search.index_requested',
        Buffer.from(JSON.stringify({ offerId: row.id, projector: 'bulk-seed' })),
        { persistent: true },
      );

      if (++i % batchSize === 0) await new Promise(res => setTimeout(res, 5));
    }
    await ch.close();
    await conn.close();

    console.log('[seed] rabbit fan-out smoke events=', rows.length * 3);
  } catch {
    console.warn('[seed] rabbit publish skipped — broker offline?');
  }
}

async function seedClientsAndTx(profileName: ScaleProfileName, partial?: string) {
  if (partial && partial !== 'all' && partial !== 'clients' && partial !== 'transactions') return;
  const profile = SCALE_PROFILES[profileName];
  const pg = await connect('client');
  await pg.connect();

  const countries = ['EG', 'SA', 'AE', 'KW', 'QA'] as const;
  const fname = ['Ahmed', 'Sara', 'Omar', 'Layla', 'Youssef'];
  const lname = ['Hassan', 'Ali', 'Nasr', 'Malik'];

  const clientRows: unknown[][] = [];
  for (let i = 0; i < profile.clients; i++) {
    const cid = slugId('client', `bulk-${i}`);
    const uid = slugId('user', `bulk-${i}`);
    const nm = `${fname[i % fname.length]} ${lname[(i >> 2) % lname.length]} ${i}`;
    clientRows.push([cid, uid, nm, countries[i % countries.length]]);
  }

  await chunkedInsert(
    pg,
    profile.pgChunkSize,
    clientRows,
    `INSERT INTO clients (id, user_id, display_name, country_code) `,
  );

  const txRows: unknown[][] = [];

  const offerIds = await fetchOfferReferences(8000);

  let idx = 0;
  while (idx < profile.transactions) {
    const c = slugId('client', `bulk-${Math.floor(randFrom(idx) * profile.clients)}`);
    const oid = offerIds.length ? offerIds[idx % offerIds.length] : slugId('offer', `rel:${profileName}:${idx % 120}`);
    const txId = rngUuid();
    const now = new Date(Date.now() - (idx % 864000));
    txRows.push([
      txId,
      c,
      'OFFER_REDEMPTION',
      oid,
      idx % 3 === 0 ? '5000' : '1200',
      'SAR',
      now,
      `seed-tx-${profileName}-${idx}`,
    ]);

    idx++;
    if (txRows.length >= profile.pgChunkSize) {
      await chunkedInsert(
        pg,
        profile.pgChunkSize,
        txRows.splice(0),
        `INSERT INTO client_transactions (id, client_id, type, reference_id, amount_minor, currency, created_at, idempotency_key) `,
      );
    }
  }
  if (txRows.length) {
    await chunkedInsert(
      pg,
      profile.pgChunkSize,
      txRows,
      `INSERT INTO client_transactions (id, client_id, type, reference_id, amount_minor, currency, created_at, idempotency_key) `,
    );
  }

  await pg.end();
  console.log('[seed] clients', profile.clients, 'transactions', profile.transactions);
}

async function seedActivityLogs(profileName: ScaleProfileName, partial?: string) {
  if (partial && partial !== 'all' && partial !== 'activity') return;
  const profile = SCALE_PROFILES[profileName];
  const pg = await connect('activity');
  await pg.connect();
  const events = ['retailer.created', 'retailer.updated', 'offer.created', 'offer.codes.uploaded', 'offer.redeemed', 'voucher.redeemed'];

  let rows: unknown[][] = [];
  for (let i = 0; i < profile.activityLogs; i++) {
    const ev = events[i % events.length]!;
    const [entity] = ev.split('.');
    const subjectId =
      entity === 'retailer'
        ? slugId('retailer', `synth-${i % Math.max(profile.retailers - 5, 1)}`)
        : slugId('offer', `rel:${profileName}:${i % profile.offersRelational}`);
    const corr = slugId('activity', `${profileName}:${i}`);
    rows.push([
      rngUuid(),
      new Date(Date.now() - i * 3000),
      ev,
      'seed-cli-system',
      'SYSTEM',
      entity!,
      subjectId,
      corr,
      JSON.stringify({
        correlationId: corr,
        actorUserId: 'seed-cli',
        entityId: subjectId,
        event: ev,
        payloadSnapshot: `synthetic-load-${profileName}:${i}`,
      }),
    ]);

    if (rows.length >= profile.pgChunkSize) {
      await chunkedInsert(
        pg,
        profile.pgChunkSize,
        rows.splice(0),
        `
        INSERT INTO activity_log (id, occurred_at, event_type, actor_id, actor_role, subject_type, subject_id, correlation_id, payload)
      `,
      );
    }
  }
  if (rows.length)
    await chunkedInsert(
      pg,
      profile.pgChunkSize,
      rows,
      `
      INSERT INTO activity_log (id, occurred_at, event_type, actor_id, actor_role, subject_type, subject_id, correlation_id, payload)
    `,
    );
  await pg.end();
  console.log('[seed] activity rows', profile.activityLogs);
}

async function main() {
  const profile = (arg('--profile') ?? 'small') as keyof typeof SCALE_PROFILES;
  if (!SCALE_PROFILES[profile]) throw new Error(`unknown profile=${profile}`);
  const reset = has('--reset');
  const partial = arg('--partial');

  await truncateAll(reset);

  /** Core graph */
  await seedRetailersAndLocations(profile as ScaleProfileName, partial);
  await seedDemoOffersPg(partial);

  /** Large relational surface */
  await seedRelationalOffersAndCodes(profile as ScaleProfileName, partial);

  /** Ledgers */
  await seedClientsAndTx(profile as ScaleProfileName, partial);

  /** Activity projector */
  await seedActivityLogs(profile as ScaleProfileName, partial);

  /** Read-model pre-warm chain */
  if (!process.argv.includes('--skip-sidecars')) {
    await bulkIndexOffers(profile as ScaleProfileName);
    await redisWarm(profile as ScaleProfileName);
    await rabbitFanoutSmoke(profile as ScaleProfileName);
  }

  console.log('[seed] ✅ completed profile=', profile);
}

main().catch(err => {
  const code = err && typeof err === 'object' ? (err as { code?: string }).code : undefined;
  if (code === '42P01') {
    console.error(
      '[seed] Postgres tables missing — start infra once (`docker compose up --build`) so Nest TypeORM synchronize creates schemas.',
    );
  }
  console.error('[seed] fatal', err);
  process.exit(1);
});
