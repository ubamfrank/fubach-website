import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateContact, isBot, contactMailConfigFromEnv, buildContactMail, createRateLimiter, clientIp, ContactError, LIMITS,
} from '../src/lib/contact.js';

const good = { name: 'Ada Obi', email: 'Ada@Example.com', phone: '+234 803 123 4567', message: 'Do you have 20 bags of POP cement?' };

test('a normal message passes and is cleaned', () => {
  const d = validateContact({ ...good, name: '  Ada\r\nBcc: x@y.com ' });
  assert.equal(d.name, 'Ada Bcc: x@y.com', 'no line breaks survive in one-line fields');
  assert.equal(d.email, 'ada@example.com');
  assert.equal(d.phone, '+234 803 123 4567');
  assert.equal(d.message, good.message);
});

test('required fields, email, phone and length limits are enforced', () => {
  assert.throws(() => validateContact(null), ContactError);
  assert.throws(() => validateContact({ ...good, name: '' }), /name, email and message/);
  assert.throws(() => validateContact({ ...good, message: '   ' }), /name, email and message/);
  assert.throws(() => validateContact({ ...good, email: 'not-an-email' }), /valid email/);
  assert.throws(() => validateContact({ ...good, email: 'a@b.com\nBcc: x@y.com' }), /valid email/);
  assert.throws(() => validateContact({ ...good, phone: 'call me' }), /phone/);
  assert.throws(() => validateContact({ ...good, message: 'hi' }), /a little more/);
  assert.throws(() => validateContact({ ...good, name: 'x'.repeat(LIMITS.name + 1) }), /name under/);
  assert.throws(() => validateContact({ ...good, message: 'x'.repeat(LIMITS.message + 1) }), /message under/);
  assert.equal(validateContact({ ...good, phone: '' }).phone, '', 'phone is optional');
});

test('honeypot: only a filled hidden field marks a bot', () => {
  assert.equal(isBot(good), false);
  assert.equal(isBot({ ...good, website: '' }), false);
  assert.equal(isBot({ ...good, website: 'http://spam.example' }), true);
  assert.equal(isBot(null), false);
});

test('without SMTP settings the form is reported as not ready (never fake success)', () => {
  const cfg = contactMailConfigFromEnv({});
  assert.equal(cfg.ready, false);
  assert.deepEqual(cfg.missing, ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS']);
});

test('default recipients: info@ with only owner@example.com on CC; overridable', () => {
  const env = { SMTP_HOST: 'smtp.zoho.com', SMTP_USER: 'info@fubachventure.com', SMTP_PASS: 'x' };
  const cfg = contactMailConfigFromEnv(env);
  assert.equal(cfg.ready, true);
  assert.equal(cfg.port, 465);
  assert.equal(cfg.secure, true);
  assert.equal(cfg.from, 'info@fubachventure.com');
  assert.deepEqual(cfg.to, ['info@fubachventure.com']);
  assert.deepEqual(cfg.cc, ['owner@example.com'], 'owner: copy to him only (11 Nov 2026)');
  const custom = contactMailConfigFromEnv({ ...env, SMTP_PORT: '587', CONTACT_TO: 'a@x.com', CONTACT_CC: '' });
  assert.equal(custom.secure, false, 'port 587 uses STARTTLS');
  assert.deepEqual(custom.to, ['a@x.com']);
  assert.deepEqual(custom.cc, [], 'an empty CONTACT_CC turns CC off');
});

test('the staff email has reply-to the customer and all the details', () => {
  const cfg = contactMailConfigFromEnv({ SMTP_HOST: 'h', SMTP_USER: 'info@fubachventure.com', SMTP_PASS: 'x' });
  const mail = buildContactMail(validateContact(good), cfg);
  assert.deepEqual(mail.to, ['info@fubachventure.com']);
  assert.deepEqual(mail.cc, ['owner@example.com']);
  assert.deepEqual(mail.replyTo, { name: 'Ada Obi', address: 'ada@example.com' });
  assert.equal(mail.from.address, 'info@fubachventure.com', 'sent from the authenticated mailbox, not the customer');
  assert.match(mail.subject, /Ada Obi/);
  assert.match(mail.text, /POP cement/);
  assert.match(mail.text, /\+234 803 123 4567/);
});

test('rate limit: per visitor and site-wide, and it resets after the window', () => {
  const allow = createRateLimiter({ perVisitor: 2, site: 3, windowMs: 1000 });
  assert.equal(allow('a', 0), true);
  assert.equal(allow('a', 1), true);
  assert.equal(allow('a', 2), false, 'third message from the same visitor is refused');
  assert.equal(allow('b', 3), true);
  assert.equal(allow('c', 4), false, 'site-wide cap');
  assert.equal(allow('a', 2000), true, 'allowed again after the window');
});

test('client IP is the last X-Forwarded-For entry (added by Caddy)', () => {
  assert.equal(clientIp(new Headers({ 'x-forwarded-for': '1.1.1.1, 2.2.2.2' })), '2.2.2.2');
  assert.equal(clientIp(new Headers()), 'local');
});
