import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { answerCustomer, cleanHistory } from '@/lib/support/agent';
import { getDisplayCatalog } from '@/lib/catalog';
import { getAccessToken } from '@/lib/zoho';
import { logHandoff } from '@/lib/support/respond';

const ORG_ID = process.env.ZOHO_ORG_ID || '';

// Limits so nobody can run up the Claude bill: 20 messages per 10 minutes per visitor, and
// 600 per 10 minutes for the whole site (a cap even if someone fakes many IP addresses).
// In memory (one server process); good enough for a single VPS.
const LIMIT = 20;
const SITE_LIMIT = 600;
const WINDOW_MS = 10 * 60 * 1000;
const hits = (globalThis.__fubachSupportHits ??= new Map());
const siteHits = (globalThis.__fubachSupportSiteHits ??= []);

/** 'ok' | 'visitor' (this visitor sent too many) | 'site' (site cap reached: chat falls back to built-in answers) */
function allowed(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= LIMIT) return 'visitor';
  while (siteHits.length && now - siteHits[0] >= WINDOW_MS) siteHits.shift();
  if (siteHits.length >= SITE_LIMIT) return 'site';
  recent.push(now);
  hits.set(ip, recent);
  siteHits.push(now);
  if (hits.size > 5000) hits.clear();
  return 'ok';
}

/**
 * The visitor's IP. Caddy (deploy/Caddyfile) appends the real client address as the LAST
 * X-Forwarded-For entry; earlier entries come from the browser and can be faked.
 */
function clientIp(request) {
  const chain = (request.headers.get('x-forwarded-for') || '').split(',').map((x) => x.trim()).filter(Boolean);
  return chain[chain.length - 1] || 'local';
}

async function zohoGet(path) {
  const token = await getAccessToken();
  const sep = path.includes('?') ? '&' : '?';
  const res = await fetch(`https://www.zohoapis.com/books/v3${path}${sep}organization_id=${ORG_ID}`, {
    headers: { Authorization: `Zoho-oauthtoken ${token}` },
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({ code: -1, message: `HTTP ${res.status}` }));
  if (data.code !== 0) throw new Error(`Zoho ${path.split('?')[0]}: ${data.message}`);
  return data;
}

/** Alert staff on Telegram (the same bot as the business alerts). Returns false if not set up. */
async function notifyStaff(text) {
  const token = process.env.SUPPORT_TELEGRAM_BOT_TOKEN;
  const chatId = process.env.SUPPORT_TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    // No customer details in the log: they are personal data
    console.warn('[support] handoff not alerted: SUPPORT_TELEGRAM_* not set');
    return false;
  }
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text }),
  });
  return res.ok;
}

/**
 * POST /api/support/chat  { messages: [{ role: 'user'|'assistant', text }] }
 * -> { reply, handoff }   handoff: null or { ticket, whatsapp_link, staff_alerted }
 */
export async function POST(request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: 'offline' }, { status: 503 });
  }
  const ip = clientIp(request);
  const limit = allowed(ip);
  if (limit === 'visitor') {
    return NextResponse.json({ error: 'Too many messages. Please wait a few minutes or message us on WhatsApp.' }, { status: 429 });
  }
  if (limit === 'site') {
    // Possible flood: customers still get the built-in answers and the WhatsApp button
    console.warn('[support] site-wide chat limit reached; serving built-in answers');
    return NextResponse.json({ error: 'offline' }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  if (!cleanHistory(body?.messages)) {
    return NextResponse.json({ error: 'Please type a message.' }, { status: 400 });
  }

  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 2, timeout: 30000 });
    const zohoReady = process.env.ZOHO_CLIENT_ID && process.env.ZOHO_REFRESH_TOKEN;
    const { reply, handoff } = await answerCustomer({
      client,
      history: body.messages,
      deps: { getCatalog: getDisplayCatalog, zohoGet: zohoReady ? zohoGet : null, notifyStaff, logHandoff },
    });
    if (handoff) console.info('[support] handoff', handoff.ticket, handoff.reason, 'alerted:', handoff.staff_alerted);
    return NextResponse.json({ reply, handoff });
  } catch (err) {
    console.error('[support/chat]', err?.status || '', err?.message);
    return NextResponse.json({ error: 'offline' }, { status: 503 });
  }
}
