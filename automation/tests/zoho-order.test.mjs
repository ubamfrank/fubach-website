// Tests for recording a paid web order in Zoho Books, against a fake Zoho that behaves like
// the real one did when tested on 12 Oct 2026:
//  - GET /contacts ignores `email=` / `email_contains=` (returns everyone); `email_startswith` filters
//  - contact email lives in contact_persons; contact names must be unique
//  - the org has NO sales-order custom fields
//  - invoices come from CONFIRMED (open) sales orders via /invoices/fromsalesorder?salesorder_id=
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recordOrderInZoho, invoiceEmailCcFromEnv } from '../src/zoho-order.ts';

function fakeZoho({ contacts = [], failPaymentOnce = false, invoiceExtra = 0, emailFails = false, ignoreRefFilter = false, pageSize = 200 } = {}) {
  const db = { contacts: contacts.map((c) => ({ status: 'active', ...c })), salesorders: [], invoices: [], payments: [], receipts: 0, emails: [] };
  const calls = [];
  let next = 1000;
  let paymentFailuresLeft = failPaymentOnce ? 1 : 0;

  // Optional worst case: Zoho ignores reference_number and returns everything, one page at a time
  const listByRef = (rows, params) => {
    const all = ignoreRefFilter ? rows : rows.filter((r) => r.reference_number === params.get('reference_number'));
    const page = Number(params.get('page') || 1);
    return { rows: all.slice((page - 1) * pageSize, page * pageSize), page_context: { page, has_more_page: page * pageSize < all.length } };
  };

  const call = async (method, path, body) => {
    const [p, qs] = path.split('?');
    const params = new URLSearchParams(qs || '');
    calls.push(`${method} ${p}`);
    let m;

    if (method === 'GET' && p === '/contacts') {
      const sw = params.get('email_startswith');
      const list = db.contacts.filter((c) => c.status === 'active').filter((c) => (sw ? (c.email || '').toLowerCase().startsWith(sw.toLowerCase()) : true));
      return { code: 0, contacts: list };
    }
    if (method === 'POST' && p === '/contacts') {
      if (db.contacts.some((c) => c.contact_name === body.contact_name)) return { code: 3062, message: `The contact name "${body.contact_name}" already exists.` };
      const c = { contact_id: String(next++), contact_name: body.contact_name, email: body.contact_persons?.[0]?.email || '', status: 'active' };
      db.contacts.push(c);
      return { code: 0, contact: c };
    }
    if (method === 'GET' && p === '/salesorders') {
      const r = listByRef(db.salesorders, params);
      return { code: 0, salesorders: r.rows, page_context: r.page_context };
    }
    if (method === 'POST' && p === '/salesorders') {
      if (body.custom_fields) return { code: 1, message: 'A custom field with the label Paystack Reference doesnot exist. Please check.' };
      const s = { salesorder_id: String(next++), status: 'draft', reference_number: body.reference_number, customer_id: body.customer_id, notes: body.notes, line_items: body.line_items, invoices: [] };
      db.salesorders.push(s);
      return { code: 0, salesorder: s };
    }
    if (method === 'POST' && (m = p.match(/^\/salesorders\/(\d+)\/status\/open$/))) {
      db.salesorders.find((s) => s.salesorder_id === m[1]).status = 'open';
      return { code: 0, message: 'Sales order status has been changed to Open.' };
    }
    if (method === 'GET' && (m = p.match(/^\/salesorders\/(\d+)$/))) {
      return { code: 0, salesorder: db.salesorders.find((s) => s.salesorder_id === m[1]) };
    }
    if (method === 'POST' && p === '/invoices/fromsalesorder') {
      const s = db.salesorders.find((x) => x.salesorder_id === params.get('salesorder_id'));
      if (!s) return { code: 5, message: 'Invalid URL Passed' };
      if (s.status !== 'open') return { code: 36004, message: 'Invoices can only be created for confirmed sales orders.' };
      const total = s.line_items.reduce((a, l) => a + l.rate * l.quantity, 0) + invoiceExtra;
      const inv = { invoice_id: String(next++), invoice_number: `INV-${String(next).padStart(6, '0')}`, status: 'draft', total, balance: total, is_emailed: false };
      db.invoices.push(inv);
      s.invoices.push({ invoice_id: inv.invoice_id });
      return { code: 0, invoice: inv };
    }
    if (method === 'GET' && (m = p.match(/^\/invoices\/(\d+)$/))) return { code: 0, invoice: db.invoices.find((i) => i.invoice_id === m[1]) };
    if (method === 'POST' && (m = p.match(/^\/invoices\/(\d+)\/status\/sent$/))) {
      db.invoices.find((i) => i.invoice_id === m[1]).status = 'sent';
      return { code: 0 };
    }
    if (method === 'GET' && p === '/customerpayments') {
      const r = listByRef(db.payments, params);
      return { code: 0, customerpayments: r.rows, page_context: r.page_context };
    }
    if (method === 'POST' && p === '/customerpayments') {
      if (paymentFailuresLeft > 0) { paymentFailuresLeft--; throw new Error('network dropped'); }
      const inv = db.invoices.find((i) => i.invoice_id === body.invoices[0].invoice_id);
      if (inv.status === 'draft') return { code: 1, message: 'Payments cannot be recorded for draft invoices.' };
      const pay = { payment_id: String(next++), reference_number: body.reference_number, amount: body.amount, customer_id: body.customer_id };
      db.payments.push(pay);
      inv.balance -= body.amount;
      inv.status = inv.balance <= 0 ? 'paid' : 'partially_paid';
      return { code: 0, payment: pay };
    }
    if (method === 'POST' && (m = p.match(/^\/invoices\/(\d+)\/email$/))) {
      if (emailFails) return { code: 1062, message: 'Invalid email address.' };
      const inv = db.invoices.find((i) => i.invoice_id === m[1]);
      // Real Zoho's default template CCs the business mailbox; only an explicit empty list prevents it
      const cc = body.cc_mail_ids === undefined ? ['shop@example.com'] : body.cc_mail_ids;
      db.emails.push({ invoice_id: m[1], to: body.to_mail_ids, cc, subject: body.subject, body: body.body, fromOrgEmail: body.send_from_org_email_id === true, at: calls.length });
      inv.is_emailed = true;
      return { code: 0, message: 'Your invoice has been sent.' };
    }
    if (method === 'GET' && (m = p.match(/^\/invoices\/(\d+)\/comments$/))) {
      return { code: 0, comments: (db.comments || []).filter((c) => c.invoice_id === m[1]) };
    }
    if (method === 'POST' && (m = p.match(/^\/invoices\/(\d+)\/comments$/))) {
      db.comments = db.comments || [];
      db.comments.push({ invoice_id: m[1], description: body.description, comment_type: 'internal' });
      return { code: 0, comment: { comment_id: String(next++) } };
    }
    if (p.startsWith('/salesreceipts')) { db.receipts++; return { code: 0, salesreceipt: { salesreceipt_id: 'R1' } }; }
    return { code: 404, message: `fake zoho has no route for ${method} ${p}` };
  };
  return { call, db, calls };
}

const existing = [
  { contact_id: '1', contact_name: 'Abiodun Adisa Ajani', email: '' },
  { contact_id: '2', contact_name: 'Francis', email: 'owner@example.com' },
  { contact_id: '3', contact_name: 'Frank Lookalike', email: 'owner@example.com.ng' },
];

const order = (over = {}) => ({
  customer: { name: 'Francis Okwuolisa Ubanozie', email: 'Owner@Example.com', phone: '0546502711', fulfilment: 'pickup' },
  cartItems: [{ item_id: '1000000000000000003', name: 'TITAN 40', price: 1000, quantity: 1 }],
  paystackRef: 'FV-1791758483605-4DQ7O',
  amount: 1000,
  paidAt: '2026-10-11T22:41:40.000Z',
  ...over,
});

test('books the order to the contact with the EXACT email, never to the first contact Zoho returns', async () => {
  const z = fakeZoho({ contacts: existing });
  const r = await recordOrderInZoho(z.call, order());
  assert.equal(r.customerId, '2', 'must be Francis (exact email), not Abiodun (first) or the lookalike');
  assert.equal(z.db.salesorders[0].customer_id, '2');
});

test('new customer: created with the email on the contact person, and found again next time', async () => {
  const z = fakeZoho({ contacts: existing });
  const newBuyer = { name: 'Ada Obi', email: 'ada.obi@example.com', phone: '08031234567', fulfilment: 'delivery', address: '12 Sample Street', city: 'Ajah', whatsapp: '+2348031234567' };
  const r1 = await recordOrderInZoho(z.call, order({ customer: newBuyer, paystackRef: 'FV-NEW-000001' }));
  const r2 = await recordOrderInZoho(z.call, order({ customer: newBuyer, paystackRef: 'FV-NEW-000002' }));
  assert.equal(r1.customerId, r2.customerId, 'second order must reuse the same contact');
  assert.equal(z.db.contacts.filter((c) => c.email === 'ada.obi@example.com').length, 1);
});

test('new customer whose name already exists in Zoho: retries with the email in the name', async () => {
  const z = fakeZoho({ contacts: existing });
  const r = await recordOrderInZoho(z.call, order({ customer: { name: 'Francis', email: 'another.francis@example.com', phone: '08031234567', fulfilment: 'pickup' }, paystackRef: 'FV-DUP-000001' }));
  const c = z.db.contacts.find((x) => x.contact_id === r.customerId);
  assert.equal(c.contact_name, 'Francis (another.francis@example.com)');
});

test('full order: one CONFIRMED sales order with the Paystack ref, one SENT invoice, one payment, NO sales receipt', async () => {
  const z = fakeZoho({ contacts: existing });
  await recordOrderInZoho(z.call, order());
  assert.equal(z.db.salesorders.length, 1);
  const so = z.db.salesorders[0];
  assert.equal(so.reference_number, 'FV-1791758483605-4DQ7O');
  assert.equal(so.status, 'open');
  assert.match(so.notes, /PICK UP/);
  assert.equal(z.db.invoices.length, 1);
  assert.equal(z.db.invoices[0].status, 'paid');
  assert.equal(z.db.payments.length, 1);
  assert.equal(z.db.payments[0].reference_number, 'FV-1791758483605-4DQ7O');
  assert.equal(z.db.payments[0].amount, 1000);
  assert.equal(z.db.receipts, 0, 'a sales receipt on top of invoice + payment would count the sale twice');
});

test('safe to run twice for the same payment: nothing is duplicated', async () => {
  const z = fakeZoho({ contacts: existing });
  const a = await recordOrderInZoho(z.call, order());
  const b = await recordOrderInZoho(z.call, order());
  assert.deepEqual(b, a);
  assert.equal(z.db.salesorders.length, 1);
  assert.equal(z.db.invoices.length, 1);
  assert.equal(z.db.payments.length, 1);
});

test('a retry after a failure part-way (payment step) does not duplicate the order or invoice', async () => {
  const z = fakeZoho({ contacts: existing, failPaymentOnce: true });
  await assert.rejects(recordOrderInZoho(z.call, order()));
  await recordOrderInZoho(z.call, order());
  assert.equal(z.db.salesorders.length, 1);
  assert.equal(z.db.invoices.length, 1);
  assert.equal(z.db.payments.length, 1);
});

test('refuses to apply a payment that does not equal the invoice total (needs a human)', async () => {
  const z = fakeZoho({ contacts: existing, invoiceExtra: 75 });
  await assert.rejects(recordOrderInZoho(z.call, order()), (e) => e.name === 'OrderNeedsReview' && /manual review/i.test(e.message));
  assert.equal(z.db.payments.length, 0);
  assert.equal(z.db.invoices[0].status, 'draft', 'a wrong invoice must not be marked sent (it would sit in receivables)');
});

test('finds an earlier order even if Zoho ignores the reference filter and the match is on a later page', async () => {
  const z = fakeZoho({ contacts: existing, ignoreRefFilter: true, pageSize: 2 });
  for (let i = 1; i <= 5; i++) await recordOrderInZoho(z.call, order({ paystackRef: `FV-OTHER-00000${i}` }));
  await recordOrderInZoho(z.call, order());
  await recordOrderInZoho(z.call, order());
  assert.equal(z.db.salesorders.filter((s) => s.reference_number === 'FV-1791758483605-4DQ7O').length, 1);
  assert.equal(z.db.payments.filter((p) => p.reference_number === 'FV-1791758483605-4DQ7O').length, 1);
  assert.equal(z.db.invoices.length, 6);
});

test('emails the PAID invoice to the customer, CC Francis only, from the business address, after the payment', async () => {
  const z = fakeZoho({ contacts: existing });
  const r = await recordOrderInZoho(z.call, order({ customer: { name: 'Ada Obi', email: 'ada@example.com', phone: '08031234567', fulfilment: 'pickup' } }));
  assert.equal(r.invoiceEmailed, true);
  assert.equal(z.db.emails.length, 1);
  const e = z.db.emails[0];
  assert.deepEqual(e.to, ['ada@example.com']);
  assert.deepEqual(e.cc, ['owner@example.com'], 'only the owner is copied, not the shop inbox');
  assert.equal(e.fromOrgEmail, false, 'org email is the personal Gmail; send from the business user instead');
  assert.match(e.subject, /INV-\d+/);
  assert.match(e.subject, /paid/i);
  assert.match(e.body, /FV-1791758483605-4DQ7O/);
  assert.match(e.body, /PAID/);
  assert.match(e.body, /₦1,000\b/, 'amounts need thousands separators');
  assert.match(e.body, /collect/i, 'pick up orders are told how collection works');
  assert.doesNotMatch(e.body, /\bVAT\b/i);
  const paymentAt = z.calls.indexOf('POST /customerpayments');
  assert.ok(paymentAt >= 0 && e.at > paymentAt, 'email only after the payment is recorded');
});

test('invoice CC is configurable, never repeats the customer, and can be turned off', async () => {
  const self = await (async () => { const z = fakeZoho({ contacts: existing }); await recordOrderInZoho(z.call, order()); return z.db.emails[0]; })();
  assert.deepEqual(self.cc, [], 'the customer (the owner) is not CC\'d to themselves');
  const z = fakeZoho({ contacts: existing });
  await recordOrderInZoho(z.call, order(), {}, { invoiceEmailCc: [] });
  assert.deepEqual(z.db.emails[0].cc, [], 'explicit empty list: no CC (Zoho default not used)');
  assert.deepEqual(invoiceEmailCcFromEnv({}), ['owner@example.com']);
  assert.deepEqual(invoiceEmailCcFromEnv({ INVOICE_EMAIL_CC: 'none' }), []);
  assert.deepEqual(invoiceEmailCcFromEnv({ INVOICE_EMAIL_CC: 'a@x.com, bad, b@y.org' }), ['a@x.com', 'b@y.org']);
});

test('large and fractional amounts are formatted for people (₦1,250,000 and ₦1,250.50)', async () => {
  const z = fakeZoho({ contacts: existing });
  await recordOrderInZoho(z.call, order({ cartItems: [{ item_id: 'BIG', name: 'Pallet', price: 1250000, quantity: 1 }], amount: 1250000, paystackRef: 'FV-BIG-000001' }));
  assert.match(z.db.emails[0].body, /₦1,250,000\b/);
  const z2 = fakeZoho({ contacts: existing });
  await recordOrderInZoho(z2.call, order({ cartItems: [{ item_id: 'F', name: 'Fraction', price: 1250.5, quantity: 1 }], amount: 1250.5, paystackRef: 'FV-FRA-000001' }));
  assert.match(z2.db.emails[0].body, /₦1,250\.50\b/);
});

test('delivery orders: the email says the price is agreed on WhatsApp and paid to the driver', async () => {
  const z = fakeZoho({ contacts: existing });
  await recordOrderInZoho(z.call, order({ customer: { name: 'Ada', email: 'ada@example.com', phone: '08031234567', fulfilment: 'delivery', address: '1 Road', city: 'Ajah', whatsapp: '+2348031234567' }, paystackRef: 'FV-DEL-000001' }));
  assert.match(z.db.emails[0].body, /WhatsApp/);
  assert.match(z.db.emails[0].body, /driver/i);
});

test('the customer name is escaped in the email (no HTML injection from the checkout form)', async () => {
  const z = fakeZoho({ contacts: existing });
  await recordOrderInZoho(z.call, order({ customer: { name: '<script>alert(1)</script>', email: 'x@example.com', phone: '08031234567', fulfilment: 'pickup' }, paystackRef: 'FV-ESC-000001' }));
  assert.doesNotMatch(z.db.emails[0].body, /<script>/);
  assert.match(z.db.emails[0].body, /&lt;script&gt;/);
});

test('never emails the invoice twice for the same payment (retries, webhook + browser)', async () => {
  const z = fakeZoho({ contacts: existing });
  await recordOrderInZoho(z.call, order());
  const again = await recordOrderInZoho(z.call, order());
  assert.equal(again.invoiceEmailed, true);
  assert.equal(z.db.emails.length, 1);
});

test('an email problem does not undo or fail the recorded order', async () => {
  const z = fakeZoho({ contacts: existing, emailFails: true });
  const r = await recordOrderInZoho(z.call, order());
  assert.equal(r.invoiceEmailed, false);
  assert.match(r.emailProblem, /Invalid email/);
  assert.equal(z.db.payments.length, 1);
});

const deliveryBuyer = { name: 'Ada Obi', email: 'ada@example.com', phone: '08031234567', fulfilment: 'delivery', address: '1 Road', city: 'Ajah', whatsapp: '+234 803 123 4567' };
const fakeWhatsApp = (result = { sent: true, id: 'wamid.1', to: '2348031234567' }) => {
  const sent = [];
  const whatsapp = async (raw, info) => { sent.push({ raw, info }); return typeof result === 'function' ? result() : result; };
  return { whatsapp, sent };
};

test('delivery order: one WhatsApp confirmation with the order details, noted on the invoice', async () => {
  const z = fakeZoho({ contacts: existing });
  const wa = fakeWhatsApp();
  const r = await recordOrderInZoho(z.call, order({ customer: deliveryBuyer, paystackRef: 'FV-WA-000001' }), { whatsapp: wa.whatsapp });
  assert.equal(r.whatsapp, 'sent');
  assert.equal(wa.sent.length, 1);
  assert.equal(wa.sent[0].raw, '+234 803 123 4567');
  assert.deepEqual(wa.sent[0].info, {
    name: 'Ada Obi', invoiceNumber: z.db.invoices[0].invoice_number, amountText: '₦1,000', ref: 'FV-WA-000001',
    fulfilmentText: 'We will message you here to agree the delivery price and time. You pay the driver on delivery.',
  });
  assert.match((z.db.comments || [])[0]?.description || '', /WhatsApp order confirmation sent/);
});

test('replay or retry: the WhatsApp confirmation is never sent twice', async () => {
  const z = fakeZoho({ contacts: existing });
  const wa = fakeWhatsApp();
  await recordOrderInZoho(z.call, order({ customer: deliveryBuyer, paystackRef: 'FV-WA-000002' }), { whatsapp: wa.whatsapp });
  const again = await recordOrderInZoho(z.call, order({ customer: deliveryBuyer, paystackRef: 'FV-WA-000002' }), { whatsapp: wa.whatsapp });
  assert.equal(again.whatsapp, 'sent');
  assert.equal(wa.sent.length, 1);
});

test('pick up order (no WhatsApp number given): no WhatsApp is sent', async () => {
  const z = fakeZoho({ contacts: existing });
  const wa = fakeWhatsApp();
  const r = await recordOrderInZoho(z.call, order(), { whatsapp: wa.whatsapp });
  assert.equal(r.whatsapp, 'skipped');
  assert.equal(wa.sent.length, 0);
});

test('a WhatsApp failure is reported and does not fail the recorded order', async () => {
  const z = fakeZoho({ contacts: existing });
  const wa = fakeWhatsApp({ sent: false, problem: 'Recipient not on the test allowed list' });
  const r = await recordOrderInZoho(z.call, order({ customer: deliveryBuyer, paystackRef: 'FV-WA-000003' }), { whatsapp: wa.whatsapp });
  assert.equal(r.whatsapp, 'failed');
  assert.match(r.whatsappProblem, /allowed list/);
  assert.equal(z.db.payments.length, 1);
  assert.equal((z.db.comments || []).length, 0, 'no "sent" note when it was not sent');
});

test('no approved template yet: WhatsApp is skipped (not failed), no note, and a later run may still send', async () => {
  const z = fakeZoho({ contacts: existing });
  const wa = fakeWhatsApp({ sent: false, skipped: true, problem: 'No approved WhatsApp order template is set (WHATSAPP_ORDER_TEMPLATE)' });
  const r = await recordOrderInZoho(z.call, order({ customer: deliveryBuyer, paystackRef: 'FV-WA-000005' }), { whatsapp: wa.whatsapp });
  assert.equal(r.whatsapp, 'skipped');
  assert.match(r.whatsappProblem, /WHATSAPP_ORDER_TEMPLATE/);
  assert.equal((z.db.comments || []).length, 0);
  assert.equal(z.db.payments.length, 1);
});

test('a WhatsApp sender that throws is contained', async () => {
  const z = fakeZoho({ contacts: existing });
  const wa = fakeWhatsApp(() => { throw new Error('boom'); });
  const r = await recordOrderInZoho(z.call, order({ customer: deliveryBuyer, paystackRef: 'FV-WA-000004' }), { whatsapp: wa.whatsapp });
  assert.equal(r.whatsapp, 'failed');
  assert.match(r.whatsappProblem, /boom/);
});

test('refuses an order with no items or no customer email', async () => {
  const z = fakeZoho({ contacts: existing });
  await assert.rejects(recordOrderInZoho(z.call, order({ cartItems: [] })), /manual review/i);
  await assert.rejects(recordOrderInZoho(z.call, order({ customer: { name: 'X', email: '' } })), /manual review/i);
  assert.equal(z.calls.length, 0, 'nothing may be sent to Zoho');
});

test('delivery order: the Zoho sales order note has the address, WhatsApp number and "customer pays driver"', async () => {
  const z = fakeZoho({ contacts: existing });
  await recordOrderInZoho(z.call, order({ customer: deliveryBuyer, paystackRef: 'FV-DNOTE-0001' }));
  const notes = z.db.salesorders[0].notes;
  assert.match(notes, /Paystack ref: FV-DNOTE-0001/);
  assert.match(notes, /DELIVERY to 1 Road, Ajah\./);
  assert.match(notes, /WhatsApp: \+234 803 123 4567/);
  assert.match(notes, /customer pays driver/);
  assert.doesNotMatch(notes, /FREE/);
});

test('free delivery order: Zoho note, invoice email and WhatsApp all say free, never "pay the driver"', async () => {
  const z = fakeZoho({ contacts: existing });
  const wa = fakeWhatsApp();
  await recordOrderInZoho(z.call, order({ customer: deliveryBuyer, paystackRef: 'FV-FREE-000001', freeDelivery: true }), { whatsapp: wa.whatsapp });
  const notes = z.db.salesorders[0].notes;
  assert.match(notes, /DELIVERY to 1 Road, Ajah\./);
  assert.match(notes, /FREE DELIVERY: do not charge the customer/);
  assert.doesNotMatch(notes, /pays driver|agree delivery price/);
  assert.match(z.db.emails[0].body, /delivery is <b>free<\/b>/);
  assert.doesNotMatch(z.db.emails[0].body, /driver|delivery price/i);
  assert.equal(wa.sent[0].info.fulfilmentText, 'Your delivery is free. We will message you here to agree the delivery time.');
});

test('free delivery flag on a pickup order changes nothing', async () => {
  const z = fakeZoho({ contacts: existing });
  await recordOrderInZoho(z.call, order({ freeDelivery: true, paystackRef: 'FV-PICKUP-0001' }));
  assert.match(z.db.salesorders[0].notes, /PICK UP/);
  assert.doesNotMatch(z.db.salesorders[0].notes, /FREE/);
});
