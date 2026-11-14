import { test } from 'node:test';
import assert from 'node:assert/strict';
import { priceOrder, validateCustomer, qualifiesForFreeDelivery, FREE_DELIVERY_FROM } from '../src/lib/order.js';

const catalog = [
  { item_id: 'A1', name: 'Metro Bond 5KG', price: 12500, available: true, description: 'bond' },
  { item_id: 'B2', name: 'Glova Paint White', price: 9500, available: true, description: '' },
  { item_id: 'C3', name: 'Sold Out Thing', price: 1000, available: false, description: '' },
  { item_id: 'D4', name: 'Pricey Pallet', price: 1200000, available: true, description: '' },
  { item_id: 'D5', name: 'Mid Pallet', price: 600000, available: true, description: '' },
];

const inAjah = { name: 'A', email: 'a@b.com', phone: '1', fulfilment: 'delivery', address: '12 Sample Street, Ajah', city: 'Lagos' };
const outsideAjah = { name: 'A', email: 'a@b.com', phone: '1', fulfilment: 'delivery', address: '5 Allen Avenue, Ikeja', city: 'Lagos' };

test('prices come from the catalog, never from the client', () => {
  const o = priceOrder([{ item_id: 'A1', quantity: 2, price: 1, rate: 1 }], catalog);
  assert.equal(o.lines[0].price, 12500);
  assert.equal(o.subtotal, 25000);
});

test('the online total is the products only: no delivery fee is ever added', () => {
  for (const customer of [null, inAjah, outsideAjah]) {
    for (const items of [[{ item_id: 'B2', quantity: 1 }], [{ item_id: 'D5', quantity: 1 }], [{ item_id: 'D4', quantity: 1 }]]) {
      const o = priceOrder(items, catalog, customer);
      assert.equal(o.total, o.subtotal);
      assert.equal(o.totalKobo, o.subtotal * 100);
      assert.equal('delivery' in o, false);
    }
  }
});

test('free delivery needs BOTH an Ajah address and ₦1,000,000 or more', () => {
  assert.equal(FREE_DELIVERY_FROM, 1000000);
  assert.equal(priceOrder([{ item_id: 'D4', quantity: 1 }], catalog, inAjah).freeDelivery, true);
  assert.equal(priceOrder([{ item_id: 'D4', quantity: 1 }], catalog, outsideAjah).freeDelivery, false);
  assert.equal(priceOrder([{ item_id: 'D5', quantity: 1 }], catalog, inAjah).freeDelivery, false);
  assert.equal(priceOrder([{ item_id: 'D4', quantity: 1 }], catalog).freeDelivery, false);
});

test('Ajah is matched in the address or city, any case, as a whole word', () => {
  const big = 1000000;
  assert.equal(qualifiesForFreeDelivery(big, { fulfilment: 'delivery', address: 'Shop 4, AJAH market', city: 'Lagos' }), true);
  assert.equal(qualifiesForFreeDelivery(big, { fulfilment: 'delivery', address: '1 Road', city: 'ajah' }), true);
  assert.equal(qualifiesForFreeDelivery(big, { fulfilment: 'delivery', address: 'Ajahs Street, Ikeja', city: 'Lagos' }), false);
  assert.equal(qualifiesForFreeDelivery(big, null), false);
});

test('exactly 1,000,000 in Ajah qualifies; one naira less does not', () => {
  assert.equal(qualifiesForFreeDelivery(1000000, inAjah), true);
  assert.equal(qualifiesForFreeDelivery(999999, inAjah), false);
});

test('merges duplicate item ids', () => {
  const o = priceOrder([{ item_id: 'A1', quantity: 1 }, { item_id: 'A1', quantity: 2 }], catalog);
  assert.equal(o.lines.length, 1);
  assert.equal(o.lines[0].quantity, 3);
});

test('rejects empty cart, unknown item and unavailable item', () => {
  assert.throws(() => priceOrder([], catalog), /empty/i);
  assert.throws(() => priceOrder([{ item_id: 'ZZ', quantity: 1 }], catalog), /unknown/i);
  assert.throws(() => priceOrder([{ item_id: 'C3', quantity: 1 }], catalog), /unavailable|out of stock/i);
});

test('rejects bad quantities', () => {
  for (const quantity of [0, -1, 1.5, 1000, '2', null, NaN]) {
    assert.throws(() => priceOrder([{ item_id: 'A1', quantity }], catalog), /quantity/i, String(quantity));
  }
});

test('rejects non-array input', () => {
  assert.throws(() => priceOrder(undefined, catalog), /empty/i);
  assert.throws(() => priceOrder('A1', catalog), /empty/i);
});

const base = { name: ' Ada ', email: ' a@b.com ', phone: ' 0803 123 4567 ' };

test('pickup: needs name, email and phone, but no address or WhatsApp', () => {
  const c = validateCustomer({ ...base, fulfilment: 'pickup', address: '', city: '' });
  assert.deepEqual(c, { name: 'Ada', email: 'a@b.com', phone: '0803 123 4567', fulfilment: 'pickup', address: '', city: '', whatsapp: '' });
});

test('delivery: needs an address and a WhatsApp number', () => {
  const c = validateCustomer({ ...base, fulfilment: 'delivery', address: ' 1 Road, Ajah ', city: '', whatsapp: ' +234 803 123 4567 ' });
  assert.deepEqual(c, { name: 'Ada', email: 'a@b.com', phone: '0803 123 4567', fulfilment: 'delivery', address: '1 Road, Ajah', city: 'Lagos', whatsapp: '+234 803 123 4567' });
  assert.throws(() => validateCustomer({ ...base, fulfilment: 'delivery', address: '', whatsapp: '08031234567' }), /address/i);
  assert.throws(() => validateCustomer({ ...base, fulfilment: 'delivery', address: '1 Road', whatsapp: '' }), /whatsapp/i);
  assert.throws(() => validateCustomer({ ...base, fulfilment: 'delivery', address: '1 Road', whatsapp: '123' }), /whatsapp/i);
});

test('must choose pickup or delivery', () => {
  assert.throws(() => validateCustomer({ ...base, address: '1 Road' }), /pick up or delivery/i);
  assert.throws(() => validateCustomer({ ...base, fulfilment: 'drone' }), /pick up or delivery/i);
});

test('validateCustomer still requires name, email and a real phone number', () => {
  assert.throws(() => validateCustomer({ ...base, name: '', fulfilment: 'pickup' }), /name/i);
  assert.throws(() => validateCustomer({ ...base, email: 'nope', fulfilment: 'pickup' }), /email/i);
  assert.throws(() => validateCustomer({ ...base, phone: '', fulfilment: 'pickup' }), /phone/i);
  assert.throws(() => validateCustomer({ ...base, phone: '12', fulfilment: 'pickup' }), /phone/i);
  assert.throws(() => validateCustomer(null), /customer/i);
});

test('pickup orders never show free delivery, even in Ajah over ₦1,000,000', () => {
  assert.equal(qualifiesForFreeDelivery(2000000, { fulfilment: 'pickup', address: 'Ajah' }), false);
});
