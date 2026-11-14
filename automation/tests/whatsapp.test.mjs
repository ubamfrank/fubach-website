import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toWhatsAppNumber, buildTemplateMessage, sendOrderWhatsApp, whatsAppConfigFromEnv, templateProblem } from '../src/whatsapp.ts';

test('phone numbers become WhatsApp international format (digits only)', () => {
  assert.equal(toWhatsAppNumber('+234 803 123 4567'), '2348031234567');
  assert.equal(toWhatsAppNumber('2348031234567'), '2348031234567');
  assert.equal(toWhatsAppNumber('0803 123 4567'), '2348031234567', 'Nigerian local 11-digit number');
  assert.equal(toWhatsAppNumber('+44 7700 900123'), '447700900123');
  assert.equal(toWhatsAppNumber('00447700900123'), '447700900123');
  assert.equal(toWhatsAppNumber('0546502711'), null, 'foreign local number without country code is ambiguous');
  assert.equal(toWhatsAppNumber('12'), null);
  assert.equal(toWhatsAppNumber(''), null);
  assert.equal(toWhatsAppNumber(undefined), null);
});

const cfg = { token: 'EAA-test-token', phoneNumberId: '123456789012345', version: 'v26.0', template: 'fubach_order_confirmation', language: 'en', params: ['name', 'invoice', 'amount', 'fulfilment'] };
const info = { name: 'Ada', invoiceNumber: 'INV-000030', amountText: '₦1,000', ref: 'FV-1-ABCDE', fulfilmentText: 'We will message you here to agree the delivery price and time.' };

test('settings from env: no template by default, English, 4 default variables', () => {
  const c = whatsAppConfigFromEnv({ WHATSAPP_TOKEN: 't', WHATSAPP_PHONE_NUMBER_ID: '1' });
  assert.equal(c.template, '');
  assert.equal(c.language, 'en');
  assert.deepEqual(c.params, ['name', 'invoice', 'amount', 'fulfilment']);
  assert.match(templateProblem(c), /WHATSAPP_ORDER_TEMPLATE/);
  const custom = whatsAppConfigFromEnv({ WHATSAPP_ORDER_TEMPLATE: 'x', WHATSAPP_TEMPLATE_LANG: 'en_US', WHATSAPP_TEMPLATE_PARAMS: 'name, ref' });
  assert.deepEqual(custom.params, ['name', 'ref']);
  assert.equal(custom.language, 'en_US');
  assert.deepEqual(whatsAppConfigFromEnv({ WHATSAPP_TEMPLATE_PARAMS: 'none' }).params, []);
  assert.match(templateProblem({ ...custom, params: ['name', 'colour'] }), /colour/);
});

test('no template configured: nothing is sent, the result says skipped', async () => {
  let calls = 0;
  const post = async () => { calls++; return { status: 200, json: { messages: [{ id: 'x' }] } }; };
  const r = await sendOrderWhatsApp(post, { ...cfg, template: '' }, '+2348031234567', info);
  assert.equal(r.sent, false);
  assert.equal(r.skipped, true);
  assert.match(r.problem, /WHATSAPP_ORDER_TEMPLATE/);
  assert.equal(calls, 0);
});

test('Meta test template hello_world is never sent to customers unless explicitly allowed', async () => {
  let calls = 0;
  const post = async () => { calls++; return { status: 200, json: { messages: [{ id: 'wamid.T' }] } }; };
  const r = await sendOrderWhatsApp(post, { ...cfg, template: 'hello_world' }, '+2348031234567', info);
  assert.equal(r.skipped, true);
  assert.equal(calls, 0);
  const allowed = await sendOrderWhatsApp(post, { ...cfg, template: 'hello_world', allowTestTemplate: true }, '+2348031234567', info);
  assert.equal(allowed.sent, true);
  const m = buildTemplateMessage({ ...cfg, template: 'hello_world', language: 'en_US' }, '2348031234567', info);
  assert.deepEqual(m.template, { name: 'hello_world', language: { code: 'en_US' } }, 'hello_world takes no parameters');
});

test('the approved template gets the configured body parameters, in order', () => {
  const m = buildTemplateMessage(cfg, '2348031234567', info);
  assert.equal(m.template.name, 'fubach_order_confirmation');
  assert.deepEqual(m.template.language, { code: 'en' });
  assert.deepEqual(m.template.components, [{
    type: 'body',
    parameters: [
      { type: 'text', text: 'Ada' },
      { type: 'text', text: 'INV-000030' },
      { type: 'text', text: '₦1,000' },
      { type: 'text', text: 'We will message you here to agree the delivery price and time.' },
    ],
  }]);
  const withRef = buildTemplateMessage({ ...cfg, params: ['name', 'ref'] }, '2348031234567', { ...info, name: 'Ada\n  Obi' });
  assert.deepEqual(withRef.template.components[0].parameters.map((p) => p.text), ['Ada Obi', 'FV-1-ABCDE'], 'no new lines (Meta rejects them)');
  assert.equal(buildTemplateMessage({ ...cfg, params: [] }, '1', info).template.components, undefined);
});

test('sends to the Cloud API messages endpoint with the bearer token and returns the message id', async () => {
  const seen = [];
  const post = async (url, body, headers) => { seen.push({ url, body, headers }); return { status: 200, json: { messages: [{ id: 'wamid.ABC' }] } }; };
  const r = await sendOrderWhatsApp(post, cfg, '+234 803 123 4567', info);
  assert.deepEqual(r, { sent: true, id: 'wamid.ABC', to: '2348031234567' });
  assert.equal(seen[0].url, 'https://graph.facebook.com/v26.0/123456789012345/messages');
  assert.equal(seen[0].headers.Authorization, 'Bearer EAA-test-token');
  assert.equal(seen[0].body.to, '2348031234567');
});

test('test-mode recipient not on the allowed list: a clear problem, not a crash', async () => {
  const post = async () => ({ status: 400, json: { error: { code: 131030, message: 'Recipient phone number not in allowed list' } } });
  const r = await sendOrderWhatsApp(post, cfg, '+2348031234567', info);
  assert.equal(r.sent, false);
  assert.match(r.problem, /allowed|test recipients|API Setup/i);
});

test('not configured or bad number: nothing is sent', async () => {
  let calls = 0;
  const post = async () => { calls++; return { status: 200, json: {} }; };
  assert.equal((await sendOrderWhatsApp(post, { ...cfg, token: '' }, '+2348031234567', info)).sent, false);
  assert.match((await sendOrderWhatsApp(post, cfg, '0546502711', info)).problem, /country code/i);
  assert.equal(calls, 0);
});

test('network failure is reported, not thrown', async () => {
  const post = async () => { throw new Error('ECONNRESET'); };
  const r = await sendOrderWhatsApp(post, cfg, '+2348031234567', info);
  assert.equal(r.sent, false);
  assert.match(r.problem, /ECONNRESET/);
});
