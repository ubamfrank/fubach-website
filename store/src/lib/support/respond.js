/**
 * Logs a support hand-off in the Respond.io inbox (contact + comment with the summary).
 * Best effort: the Telegram alert and the customer's WhatsApp button never depend on it.
 * Needs RESPOND_IO_TOKEN (Settings -> Integrations -> Developer API).
 */
const API = 'https://api.respond.io/v2';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** 'phone:+234...' | 'email:x@y.com' | null, from whatever contact the customer typed in chat */
export function contactIdentifier(contact) {
  const raw = String(contact || '').trim();
  if (EMAIL.test(raw)) return { id: `email:${raw.toLowerCase()}`, field: 'email', value: raw.toLowerCase() };
  const digits = raw.replace(/[^\d+]/g, '');
  if (/^0\d{10}$/.test(digits)) return { id: `phone:+234${digits.slice(1)}`, field: 'phone', value: `+234${digits.slice(1)}` }; // 0803... local format
  if (/^\+?\d{10,15}$/.test(digits)) { const v = digits.startsWith('+') ? digits : `+${digits}`; return { id: `phone:${v}`, field: 'phone', value: v }; }
  return null;
}

async function call(path, body, token) {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Respond.io ${path.split('/')[1]} ${res.status}`);
  return res.json().catch(() => ({}));
}

async function exists(identifier, token) {
  const res = await fetch(`${API}/contact/${encodeURIComponent(identifier)}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8000),
  });
  if (res.ok) return true;
  if (res.status === 404) return false;
  throw new Error(`Respond.io lookup ${res.status}`);
}

/** Returns true when logged, false when skipped or failed. Never throws. */
export async function logHandoff({ ticket, reason, summary, name, contact, order }, token = process.env.RESPOND_IO_TOKEN) {
  if (!token) return false;
  const who = contactIdentifier(contact);
  if (!who) return false; // no phone or email: nothing to attach the conversation to
  try {
    // The contact details are typed by an anonymous visitor and unverified: never change an
    // existing contact (that would let anyone rename a real customer). Create only if missing.
    if (!(await exists(who.id, token))) {
      await call(`/contact/create_or_update/${encodeURIComponent(who.id)}`, {
        firstName: String(name || 'Website visitor').slice(0, 60),
        [who.field]: who.value,
      }, token);
    }
    const text = [`UNVERIFIED: typed by a website visitor, not confirmed. Website chat hand-off ${ticket}`, `Reason: ${reason || 'other'}`, order && `Order: ${order}`, `Name given: ${String(name || '-').slice(0, 60)}`, `Summary: ${summary || '-'}`]
      .filter(Boolean).join('\n').slice(0, 1500);
    // A brand-new contact is not ready for a few seconds (the API answers 449): retry the comment
    for (let attempt = 0; ; attempt++) {
      try {
        await call(`/contact/${encodeURIComponent(who.id)}/comment`, { text }, token);
        return true;
      } catch (e) {
        if (attempt >= 3 || !/ 449$/.test(String(e?.message))) throw e;
        await new Promise((r) => setTimeout(r, 2000));
      }
    }
  } catch (e) {
    console.warn('[support] respond.io log failed:', String(e?.message || e).slice(0, 100));
    return false;
  }
}
