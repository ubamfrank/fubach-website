import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import {
  ContactError, validateContact, isBot, contactMailConfigFromEnv, buildContactMail, createRateLimiter, clientIp,
} from '@/lib/contact';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// 5 messages per visitor per hour, 60 per hour for the whole site
const allow = (globalThis.__fubachContactLimiter ??= createRateLimiter({ perVisitor: 5, site: 60, windowMs: 60 * 60 * 1000 }));

/**
 * POST /api/contact
 * Body: { name, email, phone?, message, website? (honeypot, must stay empty) }
 * Emails the message to CONTACT_TO (info@) with CONTACT_CC, reply-to the customer.
 * Never reports success unless the mail server accepted the email.
 */
export async function POST(request) {
  const body = await request.json().catch(() => null);

  // A bot filled the hidden field: answer like a success so it moves on, but send nothing
  if (isBot(body)) return NextResponse.json({ ok: true });

  if (!allow(clientIp(request.headers))) {
    return NextResponse.json(
      { error: 'Too many messages from you in a short time. Please try again later, or call or WhatsApp us on +234 800 000 0000.' },
      { status: 429 },
    );
  }

  let data;
  try {
    data = validateContact(body);
  } catch (err) {
    const status = err instanceof ContactError ? err.status : 400;
    return NextResponse.json({ error: err.message }, { status });
  }

  const cfg = contactMailConfigFromEnv(process.env);
  if (!cfg.ready) {
    console.error(`[contact] email is not set up: missing ${cfg.missing.join(', ')}`);
    return NextResponse.json(
      { error: 'Our message form is not working right now. Please email info@fubachventure.com or call/WhatsApp +234 800 000 0000.' },
      { status: 503 },
    );
  }

  try {
    const transport = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: { user: cfg.user, pass: cfg.pass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
    await transport.sendMail(buildContactMail(data, cfg));
  } catch (err) {
    // No customer details in the log: they are personal data
    console.error('[contact] sending failed:', err?.code || '', err?.message || err);
    return NextResponse.json(
      { error: 'We could not send your message just now. Please try again, or email info@fubachventure.com or call/WhatsApp +234 800 000 0000.' },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true });
}
