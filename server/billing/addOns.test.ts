import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createHmac } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createGovernanceRouter } from '../governance';
import { creditOffer, newCreditPurchase, validStripeSignature, type AddOnTransport } from './addOns';

test('credit offers fail closed and frontend cannot choose amount, currency or quantity', () => {
  assert.equal(creditOffer({} as NodeJS.ProcessEnv), null);
  const offer = { sku: 'klic-credits' as const, policy: 'persistent_allowance' as const, credits: 100, amount: 990, currency: 'brl', priceId: 'price_test' };
  for (const extra of [{ credits: 1000000 }, { amount: 1 }, { currency: 'usd' }, { quantity: -1 }]) assert.throws(() => newCreditPurchase({ sku: 'klic-credits', idempotencyKey: 'fixture-request-001', ...extra }, 'w', 'u', [], offer));
  assert.throws(() => newCreditPurchase({ sku: 'klic-credits', idempotencyKey: 'short' }, 'w', 'u', [], offer));
});
test('Stripe verification uses exact bytes, accepts rotated v1 and rejects replay or malformed headers', () => {
  const raw = Buffer.from('{ "id": "fixture" }'); const timestamp = Math.floor(Date.now() / 1000);
  const signed = createHmac('sha256', 'fixture-secret').update(`${timestamp}.`).update(raw).digest('hex');
  const header = `t=${timestamp},v1=${'0'.repeat(64)},v1=${signed}`;
  assert.equal(validStripeSignature(raw, header, 'fixture-secret'), true);
  assert.equal(validStripeSignature(Buffer.from('{"id":"fixture"}'), header, 'fixture-secret'), false);
  assert.equal(validStripeSignature(raw, header, 'fixture-secret', Date.now() + 3600000), false);
  assert.equal(validStripeSignature(raw, header + `,t=${timestamp}`, 'fixture-secret'), false);
  assert.equal(validStripeSignature(undefined, header, 'fixture-secret'), false);
});

test('pending credit purchases activate only once after a matching signed payment and survive persistence', async t => {
  const keys = ['CLICKO_KLIC_ADDONS_ENABLED','CLICKO_KLIC_ADDON_POLICY','STRIPE_PRICE_KLIC_CREDITS','CLICKO_KLIC_ADDON_CREDITS','CLICKO_KLIC_ADDON_AMOUNT_MINOR','CLICKO_KLIC_ADDON_CURRENCY','STRIPE_SECRET_KEY','STRIPE_WEBHOOK_SECRET'];
  const previous = new Map(keys.map(key => [key, process.env[key]]));
  Object.assign(process.env, { CLICKO_KLIC_ADDONS_ENABLED: 'true', CLICKO_KLIC_ADDON_POLICY: 'persistent_allowance', STRIPE_PRICE_KLIC_CREDITS: 'price_fixture', CLICKO_KLIC_ADDON_CREDITS: '100', CLICKO_KLIC_ADDON_AMOUNT_MINOR: '990', CLICKO_KLIC_ADDON_CURRENCY: 'brl', STRIPE_SECRET_KEY: 'sk_test_fixture', STRIPE_WEBHOOK_SECRET: 'whsec_fixture' });
  t.after(() => previous.forEach((value, key) => value === undefined ? delete process.env[key] : process.env[key] = value));
  const folder = mkdtempSync(path.join(tmpdir(), 'clicko-credit-purchase-')); const dataFile = path.join(folder, 'governance.json');
  let unavailable = false; let priceMismatch = false; let postCalls = 0; const idempotencyKeys: string[] = [];
  const metadataBySession = new Map<string, Record<string, string>>();
  const transport: AddOnTransport = async (method, route, body, key) => {
    if (unavailable) throw Object.assign(new Error('private provider body must never leak'), { code: 'ADDON_PROVIDER_UNAVAILABLE', status: 503 });
    if (route.startsWith('prices/')) return { id: 'price_fixture', type: 'one_time', active: true, unit_amount: priceMismatch ? 1 : 990, currency: 'brl' };
    if (method === 'POST') {
      postCalls++; idempotencyKeys.push(key!); assert.equal(body!.get('mode'), 'payment');
      const id = 'cs_fixture_' + key!.replace(/-/g, '_');
      metadataBySession.set(id, { clickoAddOnPurchaseId: body!.get('metadata[clickoAddOnPurchaseId]')!, workspaceId: body!.get('metadata[workspaceId]')!, sku: 'klic-credits' });
      return { id, url: 'https://checkout.stripe.com/c/pay/' + id };
    }
    const id = route.split('/').at(-1)!; return { id, payment_status: 'paid', metadata: metadataBySession.get(id) };
  };
  const app = express(); app.use(express.json({ verify: (req, _res, raw) => { (req as any).rawBody = Buffer.from(raw); } }));
  app.use(createGovernanceRouter({ dataFile, addonTransport: transport }));
  const server = app.listen(0, '127.0.0.1'); await new Promise<void>(resolve => server.once('listening', resolve));
  t.after(() => new Promise<void>(resolve => server.close(() => resolve())));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const headers = { 'Content-Type': 'application/json', 'x-workspace-id': 'ws-1', 'x-user-id': 'usr-master' };
  const call = (route: string, body?: object, extra: Record<string,string> = {}) => fetch(base + route, { method: body ? 'POST' : 'GET', headers: { ...headers, ...extra }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const allowance = async () => (await (await call('/usage')).json()).resources.klic_credits.limit;
  const before = await allowance();
  let purchase: any;
  const signedEvent = (object: object, eventId: string, valid = true, type = 'checkout.session.completed') => {
    const body = JSON.stringify({ id: eventId, type, data: { object } }); const timestamp = Math.floor(Date.now() / 1000);
    const signature = createHmac('sha256', valid ? 'whsec_fixture' : 'wrong').update(`${timestamp}.${body}`).digest('hex');
    return fetch(base + '/billing/webhook', { method: 'POST', headers: { 'Content-Type': 'application/json', 'stripe-signature': `t=${timestamp},v1=${signature}` }, body });
  };
  const paidObject = () => ({ id: purchase.providerSessionId, metadata: metadataBySession.get(purchase.providerSessionId), status: 'complete', mode: 'payment', payment_status: 'paid', amount_total: 990, currency: 'brl', payment_intent: 'pi_fixture_first' });
  await t.test('legacy grants and seat provisioning cannot create commercial benefits', async () => {
    assert.equal((await call('/subscription/add-ons', { resource: 'klic_credits', quantity: 1000000 })).status, 409);
    assert.equal((await call('/licenses', { quantity: 100 })).status, 409);
    assert.equal(await allowance(), before);
  });
  await t.test('request is durably pending, idempotent, private and not an allowance', async () => {
    const response = await call('/billing/add-ons/requests', { sku: 'klic-credits', idempotencyKey: 'purchase-fixture-0001' }); assert.equal(response.status, 202);
    purchase = (await response.json()).purchase; assert.equal(purchase.status, 'pending');
    assert.equal((await (await call('/billing/add-ons/requests', { sku: 'klic-credits', idempotencyKey: 'purchase-fixture-0001' })).json()).purchase.id, purchase.id);
    assert.equal(JSON.parse(readFileSync(dataFile, 'utf8')).creditPurchases.length, 1);
    const foreign = await call('/billing/add-ons', undefined, { 'x-workspace-id': 'ws-personal', 'x-user-id': 'usr-master-personal' });
    assert.equal((await foreign.json()).purchases.length, 0);
    assert.equal(await allowance(), before);
  });
  await t.test('fraudulent request amounts, foreign origins and foreign checkout IDs fail closed', async () => {
    assert.equal((await call('/billing/add-ons/requests', { sku: 'klic-credits', idempotencyKey: 'purchase-fixture-0002', amount: 1 })).status, 400);
    assert.equal((await call('/billing/add-ons/requests', { sku: 'klic-credits', idempotencyKey: 'purchase-fixture-0002' }, { origin: 'https://attacker.example.test' })).status, 403);
    assert.equal((await call(`/billing/add-ons/${purchase.id}/checkout`, {}, { 'x-workspace-id': 'ws-personal', 'x-user-id': 'usr-master-personal' })).status, 404);
  });
  await t.test('provider outage or mismatched price never grants credits; retry uses the saved purchase', async () => {
    unavailable = true; const failed = await call(`/billing/add-ons/${purchase.id}/checkout`, {}); assert.equal(failed.status, 503); assert.doesNotMatch(await failed.text(), /private provider body/);
    unavailable = false; priceMismatch = true; assert.equal((await call(`/billing/add-ons/${purchase.id}/checkout`, {})).status, 422); priceMismatch = false;
    const [first, second] = await Promise.all([call(`/billing/add-ons/${purchase.id}/checkout`, {}), call(`/billing/add-ons/${purchase.id}/checkout`, {})]);
    assert.equal(first.status, 200); assert.equal(second.status, 200); purchase = (await first.json()).purchase;
    assert.equal(postCalls, 1); assert.deepEqual(idempotencyKeys, [purchase.id]); assert.equal(await allowance(), before);
  });
  await t.test('diagnostic reconciliation of paid state is not authority to activate', async () => {
    const result = await (await call(`/billing/add-ons/${purchase.id}/reconcile`, {})).json();
    assert.equal(result.awaitingSignedEvent, true); assert.equal(result.granted, false); assert.equal(await allowance(), before);
  });
  await t.test('forged, unpaid, wrong amount/currency/workspace/session events do not activate', async () => {
    assert.equal((await signedEvent(paidObject(), 'evt_forged', false)).status, 400);
    for (const override of [{ amount_total: 1 }, { currency: 'usd' }, { id: 'cs_foreign' }, { metadata: { ...paidObject().metadata, workspaceId: 'foreign' } }, { payment_intent: '' }]) assert.equal((await signedEvent({ ...paidObject(), ...override }, 'evt_integrity')).status, 422);
    assert.equal((await signedEvent({ ...paidObject(), payment_status: 'unpaid' }, 'evt_unpaid')).status, 409);
    assert.equal(await allowance(), before);
  });
  await t.test('storage failure rolls back activation; replay then credits exactly once', async () => {
    writeFileSync(dataFile + '.lock', 'audit fixture lock');
    assert.equal((await signedEvent(paidObject(), 'evt_paid')).status, 503); assert.equal(await allowance(), before);
    unlinkSync(dataFile + '.lock');
    assert.equal((await signedEvent(paidObject(), 'evt_paid')).status, 200); assert.equal(await allowance(), before + 100);
    assert.equal((await (await signedEvent(paidObject(), 'evt_paid')).json()).duplicate, true);
    assert.equal((await (await signedEvent(paidObject(), 'evt_paid_redelivery')).json()).duplicate, true);
    assert.equal(await allowance(), before + 100);
    const saved = JSON.parse(readFileSync(dataFile, 'utf8'));
    assert.equal(saved.creditPurchases[0].status, 'active');
    assert.equal(saved.subscriptions.find((item: any) => item.workspaceId === 'ws-1').addOns.filter((item: any) => item.id === 'addon-' + purchase.id).length, 1);
  });
});
