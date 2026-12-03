import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { isValidSignature, checkPaidTransaction, isValidReference, signOrder, RECORD_WINDOW_MS, readPaystackJson, PaystackUnreachable } from '../src/lib/paystack.js';

const SECRET = 'sk_test_unit_only_not_a_real_key';
const sign = (body, key = SECRET) => createHmac('sha512', key).update(body).digest('hex');

test('signature: accepts the exact body signed with the secret key', () => {
  const body = JSON.stringify({ event: 'charge.success', data: { reference: 'FV-1-ABCDE' } });
  assert.equal(isValidSignature(body, sign(body), SECRET), true);
});

test('signature: rejects a changed body, wrong key, missing or malformed header, empty secret', () => {
  const body = '{"event":"charge.success"}';
  assert.equal(isValidSignature(body + ' ', sign(body), SECRET), false);
  assert.equal(isValidSignature(body, sign(body, 'sk_test_other'), SECRET), false);
  assert.equal(isValidSignature(body, '', SECRET), false);
  assert.equal(isValidSignature(body, null, SECRET), false);
  assert.equal(isValidSignature(body, 'abc', SECRET), false);
  assert.equal(isValidSignature(body, sign(body, ''), ''), false);
});

test('reference format', () => {
  assert.equal(isValidReference('FV-1791754088259-PFJA9'), true);
  assert.equal(isValidReference('x'), false);
  assert.equal(isValidReference('../../etc'), false);
  assert.equal(isValidReference(42), false);
});

const NOW = Date.parse('2026-10-12T12:00:00.000Z');
const opts = { secret: SECRET, now: NOW };

// Exactly what the server stores at initialize: details + a signature made with the secret key
const orderMeta = {
  expected_kobo: 1250000,
  customer: { name: 'Ada', email: 'a@b.com', phone: '08031234567', fulfilment: 'pickup' },
  cartItems: [{ item_id: 'A1', name: 'Bond', price: 12500, quantity: 1 }],
};
const signedMeta = (reference, meta, key = SECRET) => ({ ...meta, order_sig: signOrder(reference, meta, key) });

const good = {
  status: 'success',
  reference: 'FV-1-ABCDE',
  amount: 1250000,
  currency: 'NGN',
  paid_at: '2026-10-12T10:00:00.000Z',
  customer: { email: 'a@b.com' },
  metadata: signedMeta('FV-1-ABCDE', orderMeta),
};

test('order signature: forged metadata (attacker paid little, claims a big cart) is refused', () => {
  // Attacker uses our PUBLIC key on their own page: pays ₦100, writes their own cart and expected amount
  const forged = {
    ...good,
    amount: 10000,
    metadata: { ...orderMeta, expected_kobo: 10000, cartItems: [{ item_id: 'BIG', name: 'Pallet', price: 100, quantity: 999 }] },
  };
  const r = checkPaidTransaction(forged, opts);
  assert.equal(r.ok, false);
  assert.match(r.reason, /signature/i);
});

test('order signature: a signature made with any other key, or copied from another order, is refused', () => {
  assert.equal(checkPaidTransaction({ ...good, metadata: signedMeta('FV-1-ABCDE', orderMeta, 'sk_test_wrong') }, opts).ok, false);
  assert.equal(checkPaidTransaction({ ...good, metadata: signedMeta('FV-2-OTHER', orderMeta) }, opts).ok, false);
  const changedCart = { ...good.metadata, cartItems: [{ ...orderMeta.cartItems[0], quantity: 50 }] };
  assert.equal(checkPaidTransaction({ ...good, metadata: changedCart }, opts).ok, false);
});

test('replay: payments older than the recording window are not auto-recorded', () => {
  const old = { ...good, paid_at: new Date(NOW - (RECORD_WINDOW_MS + 60_000)).toISOString() };
  const r = checkPaidTransaction(old, opts);
  assert.equal(r.ok, false);
  assert.match(r.reason, /too old|window/i);
  assert.ok(RECORD_WINDOW_MS >= 72 * 3600 * 1000, 'must cover Paystack 72h webhook retries');
});

test('paid transaction: builds the order payload when everything matches', () => {
  const r = checkPaidTransaction(good, opts);
  assert.equal(r.ok, true);
  assert.equal(r.payload.paystackRef, 'FV-1-ABCDE');
  assert.equal(r.payload.amount, 12500);
  assert.equal(r.payload.cartItems.length, 1);
  assert.equal(r.payload.customer.fulfilment, 'pickup');
});

test('paid transaction: refuses anything that is not a clean, matching payment', () => {
  const cases = {
    'not successful': { ...good, status: 'abandoned' },
    'wrong currency': { ...good, currency: 'USD' },
    'amount differs from what the server priced': { ...good, amount: 100 },
    'no cart': { ...good, metadata: { ...good.metadata, cartItems: [] } },
    'no metadata': { ...good, metadata: null },
    'no reference': { ...good, reference: '' },
  };
  for (const [name, txn] of Object.entries(cases)) {
    const r = checkPaidTransaction(txn, opts);
    assert.equal(r.ok, false, name);
    assert.ok(r.reason, name);
  }
  assert.equal(checkPaidTransaction(null, opts).ok, false);
});

test('paid transaction: a "pending" or "failed" status is not retried as a mismatch', () => {
  assert.equal(checkPaidTransaction({ ...good, status: 'failed' }, opts).notPaid, true);
  assert.equal(checkPaidTransaction({ ...good, amount: 1 }, opts).notPaid, undefined);
});

// Paystack sits behind Cloudflare, which can answer with an HTML "you have been blocked" page
const fakeRes = (status, body, type = 'application/json', ray = 'abc123-LOS') => ({
  status, ok: status >= 200 && status < 300,
  headers: new Map([['content-type', type], ['cf-ray', ray]]),
  text: async () => body,
});

test('paystack answer: JSON is returned as data', async () => {
  assert.deepEqual(await readPaystackJson(fakeRes(200, '{"status":true}')), { status: true });
  assert.deepEqual(await readPaystackJson(fakeRes(400, '{"status":false,"message":"bad"}')), { status: false, message: 'bad' });
});

test('paystack answer: an HTML block page becomes a clear PaystackUnreachable error with status and ray id', async () => {
  const html = '<!DOCTYPE html><title>Attention Required! | Cloudflare</title>';
  await assert.rejects(readPaystackJson(fakeRes(403, html, 'text/html')), (e) =>
    e instanceof PaystackUnreachable && e.status === 403 && /403/.test(e.message) && /abc123-LOS/.test(e.message) && !/DOCTYPE/.test(e.message));
  await assert.rejects(readPaystackJson(fakeRes(502, 'Bad gateway', 'text/plain')), PaystackUnreachable);
});

test('order signature covers name, phone and city', () => {
  const meta = { customer: { name: 'A', phone: '08012345678', city: 'Lagos', email: 'a@b.co', fulfilment: 'pickup', whatsapp: '', address: '' }, cartItems: [{ item_id: '1', price: 100, quantity: 1 }], expected_kobo: 10000 };
  const ref = 'FV-TEST-123456';
  assert.notEqual(signOrder(ref, meta, SECRET), signOrder(ref, { ...meta, customer: { ...meta.customer, name: 'B' } }, SECRET));
  assert.notEqual(signOrder(ref, meta, SECRET), signOrder(ref, { ...meta, customer: { ...meta.customer, phone: '1' } }, SECRET));
  assert.notEqual(signOrder(ref, meta, SECRET), signOrder(ref, { ...meta, customer: { ...meta.customer, city: 'Abuja' } }, SECRET));
});

test('reference binding: a case variant of a paid reference is refused, the exact reference passes', () => {
  // Store references are uppercase; Paystack returns its canonical reference in txn.reference
  assert.equal(checkPaidTransaction(good, { ...opts, reference: 'FV-1-ABCDE' }).ok, true);
  const variant = checkPaidTransaction(good, { ...opts, reference: 'fv-1-abcde' });
  assert.equal(variant.ok, false);
  assert.equal(variant.notPaid, true);
  // Without a requested reference (older callers) behaviour is unchanged
  assert.equal(checkPaidTransaction(good, opts).ok, true);
});

test('idempotency: the payload carries Paystack\'s canonical reference for the dedupe key', () => {
  const r = checkPaidTransaction(good, { ...opts, reference: 'FV-1-ABCDE' });
  assert.equal(r.payload.paystackRef, 'FV-1-ABCDE');
});

// Free delivery (Ajah, ₦1,000,000 or more) must reach the Zoho task, worked out from the signed order
const bigAjahMeta = {
  expected_kobo: 100000000,
  customer: { name: 'Ada', email: 'a@b.com', phone: '08031234567', fulfilment: 'delivery', address: '12 Road, Ajah', city: 'Lagos', whatsapp: '08031234567' },
  cartItems: [{ item_id: 'A1', name: 'Bond', price: 500000, quantity: 2 }],
};
const bigAjah = { ...good, reference: 'FV-FREE-0001', amount: 100000000, metadata: signedMeta('FV-FREE-0001', bigAjahMeta) };

test('free delivery: an Ajah delivery order of ₦1,000,000 or more carries freeDelivery to the Zoho task', () => {
  const r = checkPaidTransaction(bigAjah, opts);
  assert.equal(r.ok, true);
  assert.equal(r.payload.freeDelivery, true);
});

test('free delivery: not for small orders, pickup, or outside Ajah', () => {
  assert.equal(checkPaidTransaction(good, opts).payload.freeDelivery, false);
  const outside = { ...bigAjahMeta, customer: { ...bigAjahMeta.customer, address: '5 Allen Avenue, Ikeja' } };
  assert.equal(checkPaidTransaction({ ...bigAjah, metadata: signedMeta('FV-FREE-0001', outside) }, opts).payload.freeDelivery, false);
  const pickup = { ...bigAjahMeta, customer: { ...bigAjahMeta.customer, fulfilment: 'pickup' } };
  assert.equal(checkPaidTransaction({ ...bigAjah, metadata: signedMeta('FV-FREE-0001', pickup) }, opts).payload.freeDelivery, false);
});

test('free delivery: a freeDelivery flag added to the metadata is ignored (it is not signed)', () => {
  const tampered = { ...good, metadata: { ...good.metadata, freeDelivery: true } };
  const r = checkPaidTransaction(tampered, opts);
  assert.equal(r.ok, true);
  assert.equal(r.payload.freeDelivery, false);
});
