/**
 * The support agent's tools. Read-only except hand_off_to_human, which only notifies staff.
 * Dependencies are injected ({ getCatalog, zohoGet, notifyStaff }) so the tools are testable
 * without Zoho or Telegram.
 */
import { SITE } from '../site.js';

export const TOOL_DEFINITIONS = [
  {
    name: 'search_products',
    description: 'Search the shop catalog by product name, brand or type (e.g. "pop cement", "paint", "gypsum board"). Returns matching products with price in naira, unit, availability and the page link. Use an empty query to list everything.',
    input_schema: {
      type: 'object',
      properties: { query: { type: 'string', description: 'Words to search for. Empty string lists all products.' } },
      required: ['query'],
    },
  },
  {
    name: 'get_order_status',
    description: 'Look up an order the customer already paid for. Needs the order reference (starts with FV-) AND the email address used at checkout; both must match.',
    input_schema: {
      type: 'object',
      properties: {
        reference: { type: 'string', description: 'Order reference, e.g. FV-1791833597832-X8C7U' },
        email: { type: 'string', description: 'Email used at checkout' },
      },
      required: ['reference', 'email'],
    },
  },
  {
    name: 'hand_off_to_human',
    description: 'Pass the conversation to shop staff when you cannot resolve it yourself (see your instructions for when). Call this BEFORE telling any customer to contact staff for a quote, discount, credit, order change, refund, wrong/damaged goods, payment problem or complaint, even if you lack their details. Staff are alerted and the customer is shown a WhatsApp button to continue with a person.',
    input_schema: {
      type: 'object',
      properties: {
        reason: { type: 'string', enum: ['customer_asked', 'refund_or_return', 'damaged_wrong_missing', 'payment_problem', 'quote_or_discount', 'delivery_arrangement', 'order_change', 'order_not_found', 'complaint', 'other'] },
        summary: { type: 'string', description: 'One or two sentences for staff: what the customer needs and what you already told them.' },
        customer_name: { type: 'string' },
        customer_contact: { type: 'string', description: 'Phone/WhatsApp number or email, if the customer gave one' },
        order_reference: { type: 'string' },
      },
      required: ['reason', 'summary'],
    },
  },
];

const STOP_WORDS = new Set(['the', 'a', 'an', 'of', 'for', 'and', 'do', 'you', 'have', 'sell', 'how', 'much', 'is', 'price', 'what', 'any', 'i', 'need', 'want', 'buy']);

const words = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9.]+/g, ' ').split(' ').filter((w) => w && !STOP_WORDS.has(w));
const stem = (w) => w.replace(/(es|s)$/, '');

export function searchCatalog(items, query, limit = 8) {
  const q = words(query).map(stem);
  const scored = items.map((it) => {
    const hay = words(`${it.name} ${it.category} ${it.description} ${it.unit}`).map(stem);
    const score = q.length === 0 ? 1 : q.filter((w) => hay.some((h) => h.includes(w) || w.includes(h))).length;
    return { it, score };
  });
  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || a.it.name.localeCompare(b.it.name))
    .slice(0, limit)
    .map(({ it }) => ({
      name: it.name,
      price_naira: it.price,
      unit: it.unit || 'each',
      available: it.available !== false,
      description: it.description || '',
      page: `/products/${it.item_id || it.id}`,
    }));
}

const REF = /^FV-[A-Za-z0-9-]{5,40}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function orderStatus(zohoGet, reference, email) {
  const ref = String(reference || '').trim().toUpperCase();
  const mail = String(email || '').trim().toLowerCase();
  if (!REF.test(ref)) return { found: false, problem: 'That does not look like an order reference. It starts with FV- and is in the payment email.' };
  if (!EMAIL.test(mail)) return { found: false, problem: 'Please give the email address used at checkout.' };

  const list = await zohoGet(`/salesorders?reference_number=${encodeURIComponent(ref)}`);
  const so = (list.salesorders || []).find((s) => String(s.reference_number).toUpperCase() === ref);
  if (!so) return { found: false, problem: 'No order with that reference and email.' };

  const full = (await zohoGet(`/salesorders/${so.salesorder_id}`)).salesorder || {};
  const contact = (await zohoGet(`/contacts/${full.customer_id || so.customer_id}`)).contact || {};
  const emails = [contact.email, ...(contact.contact_persons || []).map((p) => p.email)].filter(Boolean).map((e) => String(e).toLowerCase());
  // Same answer as "not found" so nobody can use the chat to learn which references exist
  if (!emails.includes(mail)) return { found: false, problem: 'No order with that reference and email.' };

  const notes = String(full.notes || '');
  const inv = (full.invoices || [])[0];
  return {
    found: true,
    reference: ref,
    date: full.date,
    items: (full.line_items || []).map((l) => `${l.name} × ${l.quantity}`),
    total_naira: full.total,
    payment: inv?.status === 'paid' || full.paid_status === 'paid' ? 'paid' : (inv?.status || 'being processed'),
    invoice_number: inv?.invoice_number || null,
    fulfilment: /PICK UP/i.test(notes) ? 'pick up from shop' : /DELIVERY/i.test(notes) ? 'delivery' : 'unknown',
    order_status: full.status === 'closed' || full.order_status === 'closed' ? 'paid and invoiced' : (full.status || 'received'),
    note: 'Delivery progress is arranged with the customer on WhatsApp and is not tracked here.',
  };
}

export function whatsAppLink(summary) {
  const text = `Hello Fubach, I was chatting on your website. ${summary}`.slice(0, 600);
  return `${SITE.whatsapp}?text=${encodeURIComponent(text)}`;
}

/** Runs one tool call. Never throws: errors come back as data for the model to handle. */
export async function runTool(name, input, deps) {
  try {
    if (name === 'search_products') {
      const items = await deps.getCatalog();
      const results = searchCatalog(items, input?.query);
      return results.length ? { results } : { results: [], note: 'No matching product. The shop may still be able to source it: offer WhatsApp.' };
    }
    if (name === 'get_order_status') {
      if (!deps.zohoGet) return { found: false, problem: 'Order lookup is not available right now.' };
      return await orderStatus(deps.zohoGet, input?.reference, input?.email);
    }
    if (name === 'hand_off_to_human') {
      const ticket = `CS-${Date.now().toString(36).toUpperCase()}`;
      const alert = [
        `🧑‍💼 Website chat needs a person (${ticket})`,
        `Reason: ${input?.reason || 'other'}`,
        input?.customer_name && `Name: ${input.customer_name}`,
        input?.customer_contact && `Contact: ${input.customer_contact}`,
        input?.order_reference && `Order: ${input.order_reference}`,
        `Summary: ${input?.summary || '-'}`,
      ].filter(Boolean).join('\n');
      let staffAlerted = false;
      try {
        staffAlerted = Boolean(await deps.notifyStaff?.(alert));
      } catch {
        staffAlerted = false;
      }
      // Also log it in the Respond.io inbox (best effort; separate from the staff alert)
      try {
        await deps.logHandoff?.({ ticket, reason: input?.reason, summary: input?.summary, name: input?.customer_name, contact: input?.customer_contact, order: input?.order_reference });
      } catch { /* the staff alert and WhatsApp button still work */ }
      return { handed_off: true, ticket, staff_alerted: staffAlerted, next_step: 'Staff are alerted. Now write the complete reply to the customer: apology or reassurance as your instructions say, exactly what to send to staff on WhatsApp +234 800 000 0000, and that a chat button is shown below. Do not promise a speed or an outcome.', whatsapp_link: whatsAppLink(`${input?.summary || ''} (ticket ${ticket})`) };
    }
    return { error: `Unknown tool ${name}` };
  } catch (e) {
    return { error: 'The lookup failed. Apologise and offer WhatsApp or try again later.', detail: String(e?.message || e).slice(0, 200) };
  }
}
