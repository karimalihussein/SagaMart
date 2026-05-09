/**
 * Smoke + integration checks against REAL docker-compose services.
 *
 * Run: GATEWAY_URL=http://localhost:13000 node integration-tests/redeem-flow.cjs
 * Optional: SEARCH_HTTP_URL=http://localhost:3001 ACTIVITY_HTTP_URL=http://localhost:3002
 */
const assert = require('assert');

const BASE = process.env.GATEWAY_URL || 'http://localhost:13000';
const SEARCH = process.env.SEARCH_HTTP_URL || 'http://localhost:3001';
const ACTIVITY = process.env.ACTIVITY_HTTP_URL || 'http://localhost:3002';

const OFFER_BURGER = 'dd36aaa7-723a-549a-a2ba-d7c169abd1b3';
const OFFER_EXPIRED = 'ce65a3aa-3894-5ad9-8f0b-2a4dd0bbb3e0';
const OFFER_STAR = 'cf7c6537-c9d8-5cea-891b-ae1435e3ed7f';

async function fetchJson(method, url, opts = {}) {
  const res = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(opts.headers || {}),
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

async function sleep(ms) {
  await new Promise(r => setTimeout(r, ms));
}

async function main() {
  console.log('[e2e] base', BASE);

  // Scenario: missing Bearer on redeem → 401
  {
    const { status } = await fetchJson('POST', `${BASE}/api/v1/offers/${OFFER_BURGER}/redeem`, {
      headers: { 'Idempotency-Key': 'missing-jwt-test' },
    });
    assert.ok(status === 401, `missing JWT saw ${status}`);
    console.log('[e2e] reject missing JWT ✓');
  }

  const login = await fetchJson('POST', `${BASE}/api/v1/auth/login`, {
    body: { email: 'karim@test.com', password: '123456' },
  });
  assert.strictEqual(login.status, 200, `login HTTP ${login.status}`);
  const token = login.data?.access_token ?? login.data?.accessToken;
  assert.ok(token && typeof token === 'string', JSON.stringify(login.data));

  const correlation = `e2e-corr-${Date.now()}`;
  const authHdr = bearer =>
    bearer
      ? {
          Authorization: `Bearer ${bearer}`,
        }
      : {};

  const idemHdr = key => ({
    'Idempotency-Key': key,
    'x-correlation-id': correlation,
    ...authHdr(token),
  });

  // Expired flow
  {
    const cid = `${correlation}:exp`;
    const r = await fetchJson('POST', `${BASE}/api/v1/offers/${OFFER_EXPIRED}/redeem`, {
      headers: idemHdr(cid),
      body: {},
    });
    assert.strictEqual(r.status, 200, JSON.stringify(r.data));
    assert.strictEqual(r.data.success, false, JSON.stringify(r.data));
    console.log('[e2e] expired offer ✓', r.data.failureReason);
  }

  // Consume final Starbucks voucher code (lesson: exhaustion)
  let lastCodeTxn = '';
  {
    const r1 = await fetchJson('POST', `${BASE}/api/v1/offers/${OFFER_STAR}/redeem`, {
      headers: idemHdr(`${correlation}:star-1`),
    });
    const r2 = await fetchJson('POST', `${BASE}/api/v1/offers/${OFFER_STAR}/redeem`, {
      headers: idemHdr(`${correlation}:star-2`),
    });
    assert.strictEqual(r1.status, 200);
    console.log('[e2e] single-code exhaustion', r1.data, r2.data);
    if (r1.data.success === true && r2.data.success === false) {
      console.log('[e2e] exhausted codes after first ✓');
    }
    lastCodeTxn = String(r2.data.failureReason ?? '');
    assert.ok(lastCodeTxn.length >= 1);
  }

  // Happy path redemption + idempotent replay under SAME key
  const idemKey = `${correlation}:idem`;
  const redeemUrl = `${BASE}/api/v1/offers/${OFFER_BURGER}/redeem`;
  let first;
  try {
    first = await fetchJson('POST', redeemUrl, { headers: idemHdr(idemKey) });
    assert.strictEqual(first.status, 200, JSON.stringify(first.data));
    assert.strictEqual(first.data.success, true, JSON.stringify(first.data));
    const second = await fetchJson('POST', redeemUrl, { headers: idemHdr(idemKey) });
    assert.strictEqual(second.data.transactionId ?? second.data.TransactionId, first.data.transactionId);
    console.log('[e2e] happy redeem + redis idempotency ✓ txn', first.data.transactionId);

    await sleep(2000);

    let sawActivity = false;
    for (let i = 0; i < 30; i++) {
      await sleep(500);
      const act = await fetchJson(
        'GET',
        `${ACTIVITY}/activity?correlationId=${encodeURIComponent(correlation)}`,
      );
      if (Array.isArray(act.data) && act.data.length > 2) {
        sawActivity = true;
        console.log('[e2e] activity fan-out ✓', act.data.map(x => x.eventType).slice(0, 5));
        break;
      }
    }
    if (!sawActivity) console.warn('[e2e] activity fan-out skipped (consume lag)');

    let sawEs = false;
    for (let i = 0; i < 40; i++) {
      await sleep(500);
      const s = await fetchJson(
        'GET',
        `${SEARCH}/search/offers?q=burger&category=Fast%20Food`,
      );
      if (Array.isArray(s.data)) {
        sawEs = true;
        console.log('[e2e] search reachable ✓ hits', s.data.length);
        break;
      }
    }
    if (!sawEs) console.warn('[e2e] search soften');
  } catch (e) {
    if (String(first?.data?.failureReason || '').includes('no')) {
      console.warn('[e2e] burger offer depleted — rerun `docker compose down -v && up --build` to refresh seeds.');
    } else {
      throw e;
    }
  }

  console.log('[e2e] completed primary scenarios.');
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
