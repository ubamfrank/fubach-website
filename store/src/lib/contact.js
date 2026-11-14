/**
 * Contact form ("Send a Message" on /contact): validation, rate limiting and the email to staff.
 * Pure helpers, kept out of the route so they can be tested without sending anything.
 *
 * Email goes through plain SMTP (nodemailer), set by env vars. With Zoho Mail for info@:
 *   SMTP_HOST=smtppro.zoho.com  SMTP_PORT=465  SMTP_USER=info@fubachventure.com  SMTP_PASS=<Zoho app password>
 * If SMTP is not set, the route answers 503 with a clear message: it never pretends to send.
 */

export const LIMITS = { name: 100, email: 254, phone: 30, message: 5000, minMessage: 10 };
export const DEFAULT_CONTACT_TO = 'info@fubachventure.com';
export const DEFAULT_CONTACT_CC = 'owner@example.com';
/** Name of the hidden field people never see. Bots that fill every input fill this one too. */
export const HONEYPOT_FIELD = 'website';

export class ContactError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = 'ContactError';
    this.status = status;
  }
}

const EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[A-Za-z]{2,}$/;
const PHONE_RE = /^[+\d\s().-]{7,30}$/;

/** One line, no control characters (stops header tricks in the subject or reply-to name). */
const oneLine = (v) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
/** Keep line breaks in the message, drop other control characters. */
const multiLine = (v) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim();

/** True when the hidden honeypot field was filled in (a bot, not a person). */
export function isBot(body) {
  return Boolean(body && typeof body === 'object' && String(body[HONEYPOT_FIELD] ?? '').trim());
}

/** Clean, checked form values, or a ContactError with a message a customer can act on. */
export function validateContact(body) {
  if (!body || typeof body !== 'object') throw new ContactError('Please fill in the form and try again.');
  const name = oneLine(body.name);
  const email = oneLine(body.email).toLowerCase();
  const phone = oneLine(body.phone);
  const message = multiLine(body.message);

  if (!name || !email || !message) throw new ContactError('Please fill in your name, email and message.');
  if (name.length > LIMITS.name) throw new ContactError(`Please keep your name under ${LIMITS.name} characters.`);
  if (email.length > LIMITS.email || !EMAIL_RE.test(email)) throw new ContactError('Please enter a valid email address.');
  if (phone && (phone.length > LIMITS.phone || !PHONE_RE.test(phone))) throw new ContactError('Please enter a valid phone number, or leave it empty.');
  if (message.length < LIMITS.minMessage) throw new ContactError('Please tell us a little more in your message.');
  if (message.length > LIMITS.message) throw new ContactError(`Please keep your message under ${LIMITS.message} characters.`);
  return { name, email, phone, message };
}

const list = (v) => String(v || '').split(',').map((x) => x.trim()).filter(Boolean);

/** SMTP + recipients from env. `ready` is false (with `missing`) when email cannot be sent. */
export function contactMailConfigFromEnv(env = process.env) {
  const port = Number(env.SMTP_PORT || 465);
  const secure = env.SMTP_SECURE ? env.SMTP_SECURE === 'true' : port === 465;
  const cfg = {
    host: env.SMTP_HOST || '',
    port,
    secure,
    user: env.SMTP_USER || '',
    pass: env.SMTP_PASS || '',
    from: env.SMTP_FROM || env.SMTP_USER || '',
    to: list(env.CONTACT_TO || DEFAULT_CONTACT_TO),
    cc: list(env.CONTACT_CC ?? DEFAULT_CONTACT_CC),
  };
  const missing = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'].filter((k) => !env[k]);
  if (!cfg.to.length) missing.push('CONTACT_TO');
  return { ...cfg, ready: missing.length === 0, missing };
}

/** The email staff receive. Reply-to is the customer, so "Reply" answers them directly. */
export function buildContactMail(data, cfg) {
  const text = [
    'New message from the website contact form (fubachventure.com/contact).',
    '',
    `Name:  ${data.name}`,
    `Email: ${data.email}`,
    `Phone: ${data.phone || '-'}`,
    '',
    'Message:',
    data.message,
    '',
    '-- Reply to this email to answer the customer directly.',
  ].join('\n');
  return {
    from: { name: 'Fubach Venture Website', address: cfg.from },
    to: cfg.to,
    cc: cfg.cc,
    replyTo: { name: data.name, address: data.email },
    subject: `Website message from ${data.name}`.slice(0, 150),
    text,
  };
}

/**
 * In-memory limiter (one server process; fine for the single VPS container).
 * Per visitor and a site-wide cap, so faking many IP addresses cannot flood the inbox.
 */
export function createRateLimiter({ perVisitor = 5, site = 60, windowMs = 60 * 60 * 1000 } = {}) {
  const hits = new Map();
  let siteHits = [];
  return function allow(key, now = Date.now()) {
    const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
    siteHits = siteHits.filter((t) => now - t < windowMs);
    if (recent.length >= perVisitor || siteHits.length >= site) {
      hits.set(key, recent);
      return false;
    }
    recent.push(now);
    hits.set(key, recent);
    siteHits.push(now);
    if (hits.size > 5000) hits.clear();
    return true;
  };
}

/**
 * The visitor's IP. Caddy (deploy/Caddyfile) appends the real client address as the LAST
 * X-Forwarded-For entry; earlier entries come from the browser and can be faked.
 */
export function clientIp(headers) {
  const chain = (headers.get('x-forwarded-for') || '').split(',').map((x) => x.trim()).filter(Boolean);
  return chain[chain.length - 1] || 'local';
}
