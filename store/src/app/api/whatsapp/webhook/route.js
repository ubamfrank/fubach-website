import { NextResponse } from 'next/server';
import crypto from 'node:crypto';

const VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN || '';
const APP_SECRET   = process.env.WHATSAPP_APP_SECRET || '';

/** GET /api/whatsapp/webhook — Meta's one-time webhook verification handshake */
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const mode      = searchParams.get('hub.mode');
  const token     = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  if (mode === 'subscribe' && VERIFY_TOKEN && token === VERIFY_TOKEN) {
    // Meta expects the raw challenge string echoed back, not JSON
    return new Response(challenge, { status: 200 });
  }
  return new Response('Forbidden', { status: 403 });
}

/** POST /api/whatsapp/webhook — incoming messages and status updates from Meta */
export async function POST(request) {
  const rawBody = await request.text();

  // Reject anything not signed by Meta with our app secret
  if (!APP_SECRET) {
    console.error('[whatsapp] WHATSAPP_APP_SECRET not set — rejecting webhook');
    return new Response('Server not configured', { status: 500 });
  }
  const signature = request.headers.get('x-hub-signature-256') || '';
  const expected  = 'sha256=' + crypto.createHmac('sha256', APP_SECRET).update(rawBody).digest('hex');
  const valid =
    signature.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  if (!valid) {
    return new Response('Invalid signature', { status: 401 });
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return new Response('Bad JSON', { status: 400 });
  }

  for (const entry of payload.entry || []) {
    for (const change of entry.changes || []) {
      const value = change.value || {};
      for (const msg of value.messages || []) {
        // Customer phone + message text are PII: mask the number, and only show text in local dev
        const from = `***${String(msg.from).slice(-4)}`;
        const text = process.env.NODE_ENV !== 'production' && msg.type === 'text' ? `: ${msg.text?.body}` : '';
        console.log(`[whatsapp] ${msg.type} message ${msg.id} from ${from}${text}`);
      }
      for (const status of value.statuses || []) {
        console.log(`[whatsapp] status ${status.status} for ${status.id}`);
      }
    }
  }

  // Always 200 quickly, or Meta retries the delivery
  return NextResponse.json({ received: true });
}
