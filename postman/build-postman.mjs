#!/usr/bin/env node
/**
 * Postman Collection v2.1 + Environment generator for SagaMart.
 * Usage: node postman/build-postman.mjs
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'postman/out');

const ev = (key, value, type = 'default') => ({ key, value, type, enabled: true });

const environment = {
  id: crypto.randomUUID(),
  name: 'SagaMart — Local (Docker)',
  values: [
    ev('baseUrl', 'http://localhost:13000'),
    ev('searchBaseUrl', 'http://localhost:3001'),
    ev('activityBaseUrl', 'http://localhost:3002'),
    ev('elasticUrl', 'http://localhost:9200'),
    ev('rabbitMgmtUrl', 'http://localhost:15672'),
    ev('rabbitUser', 'sagamart'),
    ev('rabbitPass', 'sagamart', 'secret'),
    ev('jwtAdminToken', '', 'secret'),
    ev('jwtToken', '', 'secret'),
    ev('retailerId', ''),
    ev('offerId', ''),
    ev('voucherId', ''),
    ev('clientId', '7a34067e-e8f1-5205-92af-606e45a753db'),
    ev('partnerId', 'a8901ad1-b97f-5107-9cf3-fa7ec029f1d8'),
    ev('categoryFastFood', 'cat-fast-food'),
    ev('tagPopular', 'tag-popular'),
    ev('correlationId', ''),
    ev('idempotencyKey', ''),
    ev('lastRedeemTxn', ''),
    ev('lastCorrelationId', ''),
    ev('seedOfferBurger', 'dd36aaa7-723a-549a-a2ba-d7c169abd1b3'),
    ev('seedOfferExpired', 'ce65a3aa-3894-5ad9-8f0b-2a4dd0bbb3e0'),
    ev('seedOfferSingleCode', 'cf7c6537-c9d8-5cea-891b-ae1435e3ed7f'),
    ev('voucherCodeIssued', 'VOUCH-PM-' + crypto.randomUUID().slice(0, 8).toUpperCase()),
    ev('adminEmailLab', 'lab-admin@postman.sagamart'),
    ev('adminPassLab', 'PostmanLab!2026', 'secret'),
    ev('clientEmailLab', 'lab-client@postman.sagamart'),
    ev('clientPassLab', 'PostmanLab!2026', 'secret'),
  ],
};

const noAuth = { type: 'noauth' };
const bearerAdmin = { type: 'bearer', bearer: [{ key: 'token', value: '{{jwtAdminToken}}', type: 'string' }] };
const bearerClient = { type: 'bearer', bearer: [{ key: 'token', value: '{{jwtToken}}', type: 'string' }] };

const corrHeader = {
  key: 'x-correlation-id',
  value: '{{correlationId}}',
  type: 'text',
  description: 'Cross-service trace id (HTTP → gRPC metadata → Rabbit outbox headers).',
};

const preFreshCorrelation = {
  listen: 'prerequest',
  script: {
    type: 'text/javascript',
    exec: [
      'const cid = pm.variables.replaceIn("{{$guid}}");',
      "pm.environment.set('correlationId', cid);",
      "pm.request.headers.upsert({ key: 'x-correlation-id', value: cid });",
    ],
  },
};

const testJson = lines => ({
  listen: 'test',
  script: { type: 'text/javascript', exec: lines },
});

function R(name, opts) {
  const {
    method = 'GET',
    url,
    auth = noAuth,
    body,
    desc = '',
    pre = [preFreshCorrelation],
    tests = [],
    headers = [],
  } = opts;
  const h = [corrHeader, ...headers].filter(Boolean);
  const evs = [];
  if (pre?.length) evs.push(...pre);
  if (tests?.length) evs.push(testJson(tests));
  const req = {
    auth,
    method,
    header: h,
    url,
    description: desc,
  };
  if (body !== undefined) {
    req.body = { mode: 'raw', raw: body, options: { raw: { language: 'json' } } };
  }
  return { name, event: evs, request: req };
}

const u = pathSuffix => `{{baseUrl}}/api/v1${pathSuffix}`;

const collection = {
  info: {
    name: 'SagaMart • Enterprise Integration Lab',
    description: `**Full-stack distributed systems workshop collection** for the SagaMart NestJS / gRPC / RabbitMQ / Redis / Elasticsearch reference implementation.

## Canonical execution order
1. **Auth** — capture \`jwtAdminToken\` + \`jwtToken\`
2. **Retailers → Locations → Categories/Tags** — catalogue slice
3. **Offers → Offer Codes** — promotional aggregate with transactional outbox
4. **Offer Redemption** — saga-style orchestration + Redis idempotency
5. **Vouchers** — single-owner coupon aggregate
6. **Clients / Transactions** — ledger verification
7. **Search / Activity** — eventual read models
8. **Health** — liveness surface

## Architecture notes
- REST only at **gateway** (\`baseUrl\`). Internal microservices speak **gRPC**; search/activity expose narrow HTTP read APIs.
- **Categories** and **Tags** are not CRUD resources — they are **string chips** on retailers (\`categoryIds\`, \`tagIds\`).
- **Business partners** are UUID facets (\`businessPartnerId\`) without partner gateway routes in this build.

## References
- [NestJS](https://docs.nestjs.com/)
- [gRPC metadata](https://grpc.io/docs/guides/metadata/)
- [Transactional outbox](https://microservices.io/patterns/data/transactional-outbox.html)
- [Saga](https://microservices.io/patterns/data/saga.html)`,
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    _postman_id: crypto.randomUUID(),
  },
  auth: noAuth,
  event: [
    {
      listen: 'prerequest',
      script: {
        type: 'text/javascript',
        exec: [
          "if (!pm.environment.get('correlationId')) {",
          '  pm.environment.set("correlationId", pm.variables.replaceIn("{{$guid}}"));',
          '}',
        ],
      },
    },
  ],
  item: [],
};

/** --- Folders --- */
collection.item.push({
  name: 'Auth',
  item: [
    R('Register Admin (lab user)', {
      method: 'POST',
      url: u('/auth/register'),
      auth: noAuth,
      body: `{"email":"{{adminEmailLab}}","password":"{{adminPassLab}}","role":"ADMIN"}`,
      desc: 'Creates perimeter identity. Re-run may return error (email taken) — acceptable for demos.',
      tests: ["pm.expect([200]).to.include(pm.response.code);", 'try { pm.response.json(); } catch(e){};'],
    }),
    R('Register Client (lab user)', {
      method: 'POST',
      url: u('/auth/register'),
      auth: noAuth,
      body: `{"email":"{{clientEmailLab}}","password":"{{clientPassLab}}","role":"CLIENT"}`,
      tests: ['pm.expect(pm.response.responseTime).to.be.below(20000);'],
    }),
    R('Login Admin → persist jwtAdminToken', {
      method: 'POST',
      url: u('/auth/login'),
      auth: noAuth,
      body: `{"email":"{{adminEmailLab}}","password":"{{adminPassLab}}"}`,
      tests: [
        "pm.expect(pm.response.code).to.eql(200);",
        'const j=pm.response.json();',
        'const t=j.access_token||j.accessToken;',
        'pm.expect(t).to.be.a("string");',
        "pm.environment.set('jwtAdminToken', t);",
      ],
    }),
    R('Login Admin (seeded fallback)', {
      method: 'POST',
      url: u('/auth/login'),
      auth: noAuth,
      body: '{"email":"admin@sagamart.test","password":"admin123"}',
      desc: 'If lab admin absent, hydrate admin bearer from deterministic seed.',
      tests: [
        "if(pm.response.code===200){",
        " const j=pm.response.json();",
        " pm.environment.set('jwtAdminToken', j.access_token||j.accessToken);",
        '}',
      ],
    }),
    R('Login Client (lab) → persist jwtToken', {
      method: 'POST',
      url: u('/auth/login'),
      auth: noAuth,
      body: `{"email":"{{clientEmailLab}}","password":"{{clientPassLab}}"}`,
      tests: [
        "pm.expect(pm.response.code).to.eql(200);",
        'const j=pm.response.json();',
        "pm.environment.set('jwtToken', j.access_token||j.accessToken);",
      ],
    }),
    R('Login Client (seeded Karim)', {
      method: 'POST',
      url: u('/auth/login'),
      auth: noAuth,
      body: '{"email":"karim@test.com","password":"123456"}',
      desc: 'Aligns with bootstrapped \`clientId\` UUID in client-service.',
      tests: [
        "if(pm.response.code===200){",
        " const j=pm.response.json();",
        " pm.environment.set('jwtToken', j.access_token||j.accessToken);",
        '}',
      ],
    }),
  ],
});

collection.item.push({
  name: 'Retailers',
  auth: bearerAdmin,
  item: [
    R('Create Retailer', {
      auth: bearerAdmin,
      method: 'POST',
      url: u('/retailers'),
      body: JSON.stringify(
        {
          name: 'Postman Labs Retailer',
          businessPartnerId: '{{partnerId}}',
          categoryIds: ['{{categoryFastFood}}'],
          tagIds: ['{{tagPopular}}'],
        },
        null,
        2,
      ),
      desc: 'Gateway → \`RetailerService\` gRPC → optional \`retailer.created\` fan-out for integration smoke.',
      tests: [
        "pm.expect(pm.response.code).to.eql(200);",
        'const j=pm.response.json();',
        "pm.environment.set('retailerId', j.id);",
        'pm.expect(pm.environment.get("retailerId")).to.match(/^[0-9a-f-]{36}$/i);',
      ],
    }),
    R('List Retailers', {
      auth: bearerAdmin,
      method: 'GET',
      url: u('/retailers?page=0&size=50'),
      tests: ["pm.response.to.have.status(200);", 'const j=pm.response.json();', 'pm.expect(j.items).to.be.an("array");'],
    }),
    R('Get Retailer', {
      auth: bearerAdmin,
      method: 'GET',
      url: u('/retailers/{{retailerId}}'),
      tests: ['pm.response.to.have.status(200);'],
    }),
    R('Patch Retailer', {
      auth: bearerAdmin,
      method: 'PATCH',
      url: u('/retailers/{{retailerId}}'),
      body: '{"name":"Postman Labs Retailer (renamed)"}',
      tests: ['pm.response.to.have.status(200);'],
    }),
  ],
});

collection.item.push({
  name: 'Retailer Locations',
  auth: bearerAdmin,
  item: [
    R('Add Location — Cairo', {
      auth: bearerAdmin,
      method: 'POST',
      url: u('/retailers/{{retailerId}}/locations'),
      body: JSON.stringify({
        city: 'Cairo',
        countryCode: 'EG',
        address: 'Tahrir Lab Branch',
        lat: 30.0444,
        lng: 31.2357,
      }),
      tests: ['pm.response.to.have.status(200);'],
    }),
  ],
});

collection.item.push({
  name: 'Categories',
  description:
    '**No standalone category service** — chips are opaque strings on \`Retailer.categoryIds\` used for search hints + UX filters.',
  auth: bearerAdmin,
  item: [
    R('Attach category chips (Fast Food + Electronics)', {
      auth: bearerAdmin,
      method: 'PATCH',
      url: u('/retailers/{{retailerId}}'),
      body: '{"categoryIds":["cat-fast-food","cat-electronics"]}',
      tests: ['pm.response.to.have.status(200);'],
    }),
  ],
});

collection.item.push({
  name: 'Tags',
  description: 'Chip model mirrors categories via \`Retailer.tagIds\`.',
  auth: bearerAdmin,
  item: [
    R('Attach tag chips (popular + trending)', {
      auth: bearerAdmin,
      method: 'PATCH',
      url: u('/retailers/{{retailerId}}'),
      body: '{"tagIds":["tag-popular","tag-trending"]}',
      tests: ['pm.response.to.have.status(200);'],
    }),
  ],
});

collection.item.push({
  name: 'Offers',
  auth: bearerAdmin,
  item: [
    R('Create Offer (+ searchHints)', {
      auth: bearerAdmin,
      method: 'POST',
      url: u('/offers'),
      body: JSON.stringify(
        {
          retailerId: '{{retailerId}}',
          title: 'Postman CQRS Burger',
          description: 'Demonstrates deterministic command path + eventual search projection seeds',
          price: { amountMinor: '6000', currency: 'SAR' },
          discount: { amountMinor: '2500', currency: 'SAR' },
          totalCodes: 8,
          expiresAtUnix: 4135689600,
          searchHints: {
            retailerName: 'PostmanLabs',
            categoryNames: ['Fast Food'],
            tagNames: ['popular'],
          },
        },
        null,
        2,
      ),
      tests: [
        'pm.response.to.have.status(200);',
        'const j=pm.response.json();',
        "pm.environment.set('offerId', j.id);",
        'pm.expect(pm.environment.get("offerId")).to.match(/^[0-9a-f-]{36}$/i);',
      ],
    }),
    R('List Offers', {
      auth: bearerAdmin,
      method: 'GET',
      url: u('/offers?page=0&size=20'),
      tests: ['pm.response.to.have.status(200);'],
    }),
    R('Get Offer', {
      auth: bearerAdmin,
      method: 'GET',
      url: u('/offers/{{offerId}}'),
      tests: ['pm.response.to.have.status(200);'],
    }),
    R('Patch Offer', {
      auth: bearerAdmin,
      method: 'PATCH',
      url: u('/offers/{{offerId}}'),
      body: '{"title":"Postman CQRS Burger (v2)","description":"OfferUpdated → outbox → Rabbit"}',
      tests: ['pm.response.to.have.status(200);'],
    }),
  ],
});

collection.item.push({
  name: 'Offer Codes',
  auth: bearerAdmin,
  item: [
    R('Upload bulk codes', {
      auth: bearerAdmin,
      method: 'POST',
      url: u('/offers/{{offerId}}/codes'),
      body: '{"codes":["PM-BULK-A","PM-BULK-B"]}',
      tests: ['pm.response.to.have.status(200);'],
    }),
    R('List codes + statuses', {
      auth: bearerAdmin,
      method: 'GET',
      url: u('/offers/{{offerId}}/codes'),
      tests: [
        'pm.response.to.have.status(200);',
        'const j=pm.response.json();',
        'pm.expect(j.codes).to.be.an("array");',
      ],
    }),
  ],
});

collection.item.push({
  name: 'Offer Redemption',
  auth: bearerClient,
  description: 'CLIENT bearer only. Implements **Reserve → Client ledger → Finalize** with Redis idempotent guard.',
  item: [
    R('FULL — Redeem offer (happy)', {
      auth: bearerClient,
      method: 'POST',
      url: u('/offers/{{offerId}}/redeem'),
      headers: [{ key: 'Idempotency-Key', value: '{{idempotencyKey}}', type: 'text' }],
      pre: [
        preFreshCorrelation,
        {
          listen: 'prerequest',
          script: {
            exec: [`pm.environment.set('idempotencyKey', pm.variables.replaceIn('idem-{{$guid}}'));`],
            type: 'text/javascript',
          },
        },
      ],
      tests: [
        'pm.response.to.have.status(200);',
        'const j = pm.response.json();',
        "pm.test('envelope keys', () => pm.expect(j).to.include.keys('success','status'));",
        `if(j.success){ pm.environment.set('lastRedeemTxn', j.transactionId); pm.environment.set('lastRedeemCode', j.code); }`,
        "pm.environment.set('lastCorrelationId', pm.environment.get('correlationId'));",
      ],
    }),
    R('FULL — Replay same Idempotency-Key (duplicate guard)', {
      auth: bearerClient,
      method: 'POST',
      url: u('/offers/{{offerId}}/redeem'),
      headers: [{ key: 'Idempotency-Key', value: '{{idempotencyKey}}', type: 'text' }],
      tests: [
        'pm.response.to.have.status(200);',
        'const j = pm.response.json();',
        'const prev = pm.environment.get("lastRedeemTxn");',
        'if (prev && j.success) pm.expect(j.transactionId).to.eql(prev);',
      ],
    }),
    R('Verify client transactions (ledger ripple)', {
      auth: bearerAdmin,
      method: 'GET',
      url: u('/clients/{{clientId}}/transactions?page=0&size=50'),
      desc: 'Cross-folder validation — uses **admin** token to read ledger.',
      tests: ['pm.response.to.have.status(200);'],
    }),
    R('Failure — Offer expired (seeded id)', {
      auth: bearerClient,
      method: 'POST',
      url: u('/offers/{{seedOfferExpired}}/redeem'),
      headers: [{ key: 'Idempotency-Key', value: 'exp-{{$guid}}', type: 'text' }],
      tests: [
        'pm.response.to.have.status(200);',
        'pm.expect(pm.response.json().success).to.eql(false);',
      ],
    }),
    R('Failure — No Idempotency-Key header', {
      auth: bearerClient,
      method: 'POST',
      url: u('/offers/{{seedOfferBurger}}/redeem'),
      tests: ['pm.expect(pm.response.code).to.eql(400);'],
    }),
    R('Failure — Invalid JWT bearer', {
      auth: noAuth,
      method: 'POST',
      url: u('/offers/{{seedOfferBurger}}/redeem'),
      headers: [
        { key: 'Authorization', value: 'Bearer completely.invalid.jwt', type: 'text' },
        { key: 'Idempotency-Key', value: 'bad-auth-{{$guid}}', type: 'text' },
      ],
      tests: ['pm.expect(pm.response.code).to.eql(401);'],
    }),
    R('EDGE — Exhaust seeded single-code Starbucks offer', {
      auth: bearerClient,
      method: 'POST',
      url: u('/offers/{{seedOfferSingleCode}}/redeem'),
      headers: [
        { key: 'Idempotency-Key', value: 'sb1-{{$guid}}', type: 'text' },
      ],
      desc: 'First attempt should succeed if code still AVAILABLE after prior runs.',
      tests: ['pm.response.to.have.status(200);', 'pm.response.json();'],
    }),
    R('EDGE — Starbucks second redeem (expect failure — no codes)', {
      auth: bearerClient,
      method: 'POST',
      url: u('/offers/{{seedOfferSingleCode}}/redeem'),
      headers: [{ key: 'Idempotency-Key', value: 'sb2-{{$guid}}', type: 'text' }],
      tests: [
        'pm.response.to.have.status(200);',
        'const j=pm.response.json();',
        'pm.expect(j.success).to.eql(false);',
      ],
    }),
  ],
});

collection.item.push({
  name: 'Vouchers',
  auth: bearerAdmin,
  item: [
    R('Issue deterministic voucher (+ explicit code)', {
      auth: bearerAdmin,
      method: 'POST',
      url: u('/vouchers'),
      body: JSON.stringify({
        retailer_id: '{{retailerId}}',
        client_id: '{{clientId}}',
        value: { amount_minor: '1500', currency: 'SAR' },
        expires_at_unix: 4135689600,
        voucher_id: '{{voucherId}}',
        code: '{{voucherCodeIssued}}',
      }),
      pre: [
        preFreshCorrelation,
        {
          listen: 'prerequest',
          script: {
            exec: [
              `if(!pm.environment.get('voucherId')||pm.environment.get('voucherId').length<8){`,
              `  pm.environment.set('voucherId', pm.variables.replaceIn('{{$guid}}'));`,
              `}`,
            ],
            type: 'text/javascript',
          },
        },
      ],
      tests: [
        'pm.response.to.have.status(200);',
        'const j=pm.response.json();',
        "pm.environment.set('voucherId', j.id||j.payload?.id);",
      ],
    }),
    R('List vouchers (admin filter)', {
      auth: bearerAdmin,
      method: 'GET',
      url: u('/vouchers?page=0&size=50&clientId={{clientId}}'),
      tests: ['pm.response.to.have.status(200);'],
    }),
  ],
});

collection.item.push({
  name: 'Voucher Codes',
  auth: bearerClient,
  description: 'Codes originate from issuance — inspect via client-scoped voucher list.',
  item: [
    R('CLIENT list vouchers (shows codes)', {
      auth: bearerClient,
      method: 'GET',
      url: u('/vouchers?page=0&size=20'),
      tests: [
        'pm.response.to.have.status(200);',
        'const j=pm.response.json();',
        'pm.expect(j.items).to.be.an("array");',
      ],
    }),
  ],
});

collection.item.push({
  name: 'Voucher Redemption',
  auth: bearerClient,
  item: [
    R('Redeem voucher by code (+ idempotent header)', {
      auth: bearerClient,
      method: 'POST',
      url: u('/vouchers/{{voucherId}}/redeem'),
      body: '{"code":"{{voucherCodeIssued}}"}',
      headers: [{ key: 'Idempotency-Key', value: 'vouch-{{$guid}}', type: 'text' }],
      tests: [
        'pm.response.to.have.status(200);',
        'const j=pm.response.json();',
        "// success boolean naming from grpc camelCase/snake coexistence\n",
        "pm.expect(j.success!==undefined||j.failure_reason!==undefined).to.be.true;",
      ],
    }),
    R('Failure — invalid voucher code', {
      auth: bearerClient,
      method: 'POST',
      url: u('/vouchers/{{voucherId}}/redeem'),
      body: '{"code":"NO-SUCH-CODE-{{$guid}}"}',
      headers: [{ key: 'Idempotency-Key', value: 'vf-{{$guid}}', type: 'text' }],
      tests: [
        'pm.response.to.have.status(200);',
        'const j = pm.response.json();',
        "pm.expect(j.success === false);",
      ],
    }),
  ],
});

collection.item.push({
  name: 'Clients',
  auth: bearerAdmin,
  item: [
    R('List clients — capture client UUIDs', {
      auth: bearerAdmin,
      method: 'GET',
      url: u('/clients?page=0&size=100'),
      tests: [
        'pm.response.to.have.status(200);',
        `const rows = pm.response.json().items || [];`,
        `const karim = rows.find(x=> (x.display_name||x.displayName)==='Karim');`,
        `if(karim) pm.environment.set('clientId', karim.id);`,
      ],
    }),
    R('Get client', {
      auth: bearerAdmin,
      method: 'GET',
      url: u('/clients/{{clientId}}'),
      tests: ['pm.response.to.have.status(200);'],
    }),
  ],
});

collection.item.push({
  name: 'Client Transactions',
  auth: bearerAdmin,
  item: [
    R('Ledger history for client UUID', {
      auth: bearerAdmin,
      method: 'GET',
      url: u('/clients/{{clientId}}/transactions?page=0&size=50'),
      tests: ['pm.response.to.have.status(200);'],
    }),
  ],
});

collection.item.push({
  name: 'Business Partners',
  description:
    'Partners are **UUID facets** (`businessPartnerId`) passed when creating retailers. No dedicated REST controller exists in this educational build.',
  item: [
    R('Reference — partner seed UUIDs', {
      method: 'GET',
      url: u('/health'),
      auth: noAuth,
      pre: [],
      tests: [
        "pm.test('doc', () => true);",
        "// Amazon a8901ad1… · noon 56b0f5… (see slugId partner:* seeds)",
      ],
      desc: 'Static reference — reuse `partnerId` environment variable aligned with deterministic seeds.',
    }),
  ],
});

collection.item.push({
  name: 'Search',
  auth: noAuth,
  item: [
    R('Gateway search proxy — full text q + category facet', {
      auth: noAuth,
      method: 'GET',
      url: '{{baseUrl}}/api/v1/search?q=burger&category=Fast%20Food&page=0&size=10',
      pre: [preFreshCorrelation],
      tests: ['pm.response.to.have.status(200);', 'pm.expect(pm.response.json()).to.be.an("array");'],
    }),
    R('Autocomplete', {
      auth: noAuth,
      method: 'GET',
      url: '{{baseUrl}}/api/v1/search/autocomplete?q=bur',
      tests: ['pm.response.to.have.status(200);'],
    }),
    R('INTERNAL — projector direct offers index', {
      auth: noAuth,
      method: 'GET',
      url: '{{searchBaseUrl}}/search/offers?q=burger',
      tests: ['pm.expect([200]).to.include(pm.response.code);'],
    }),
  ],
});

collection.item.push({
  name: 'Activity Logs',
  auth: noAuth,
  item: [
    R('Correlation slice — last redeem trace', {
      auth: noAuth,
      method: 'GET',
      url: '{{activityBaseUrl}}/activity?correlationId={{lastCorrelationId}}',
      desc: 'Requires `lastCorrelationId` populated by happy-path redeem test.',
      tests: ['pm.expect(pm.response.code).to.eql(200);'],
    }),
    R('Via gateway `/activities`', {
      auth: noAuth,
      method: 'GET',
      url: '{{baseUrl}}/api/v1/activities',
      tests: ['pm.expect(pm.response.code).to.eql(200);'],
    }),
    R('Direct projector — correlation filter', {
      auth: noAuth,
      method: 'GET',
      url: '{{activityBaseUrl}}/activity?correlationId={{correlationId}}',
      tests: ['pm.expect(pm.response.code).to.eql(200);'],
    }),
    R('Subject partition — offer bounded context', {
      auth: noAuth,
      method: 'GET',
      url: '{{activityBaseUrl}}/activity?subjectType=offer&subjectId={{offerId}}',
      tests: ['pm.expect(pm.response.code).to.eql(200);'],
    }),
  ],
});

collection.item.push({
  name: 'Health Checks',
  auth: noAuth,
  item: [
    R('Gateway health', {
      auth: noAuth,
      url: '{{baseUrl}}/api/v1/health',
      pre: [],
      tests: ["pm.expect(pm.response.json().status).to.eql('ok');"],
    }),
    R('Search service health', { auth: noAuth, url: '{{searchBaseUrl}}/health', pre: [], tests: [] }),
    R('Activity service health', { auth: noAuth, url: '{{activityBaseUrl}}/health', pre: [], tests: [] }),
    R('Elasticsearch cluster health', {
      auth: noAuth,
      url: '{{elasticUrl}}/_cluster/health',
      pre: [],
      tests: ['pm.test("ES responds", () => pm.expect(pm.response.code).to.eql(200));'],
    }),
    R('RabbitMQ management overview', {
      auth: {
        type: 'basic',
        basic: [
          { key: 'username', value: '{{rabbitUser}}', type: 'string' },
          { key: 'password', value: '{{rabbitPass}}', type: 'string' },
        ],
      },
      url: '{{rabbitMgmtUrl}}/api/overview',
      pre: [],
      tests: ['pm.expect(pm.response.code).to.eql(200);'],
    }),
  ],
});

collection.item.push({
  name: 'Internal Testing',
  description: 'Failure injection + cleanup operations that mutate catalog state.',
  auth: bearerAdmin,
  item: [
    R('Archive offer (optional cleanup)', {
      auth: bearerAdmin,
      method: 'DELETE',
      url: u('/offers/{{offerId}}'),
      body: '{"reason":"postman_lab_teardown"}',
      desc: 'Soft archive via domain event — run last to avoid breaking redemption replicas mid-suite.',
      tests: ['pm.expect(pm.response.code).to.eql(200);'],
    }),
    R('Delete retailer (optional destructive)', {
      auth: bearerAdmin,
      method: 'DELETE',
      url: u('/retailers/{{retailerId}}'),
      desc: '**Destructive** — removes retailer aggregate from in-memory catalog (dev profile).',
      tests: ['pm.expect(pm.response.code).to.eql(200);'],
    }),
  ],
});

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'SagaMart.postman_collection.json'), JSON.stringify(collection, null, 2));
fs.writeFileSync(path.join(OUT, 'SagaMart.local.postman_environment.json'), JSON.stringify(environment, null, 2));
console.log('Generated postman/out/SagaMart.postman_collection.json');
console.log('Generated postman/out/SagaMart.local.postman_environment.json');
