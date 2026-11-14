/**
 * Customer service agent: Claude + the shop's tools, following the tool-use pattern from the
 * Claude Cookbook (tool_use/customer_service_agent). The Anthropic client is injected for tests.
 */
import { SYSTEM_PROMPT } from './knowledge.js';
import { TOOL_DEFINITIONS, runTool } from './tools.js';

export const SUPPORT_MODEL = process.env.SUPPORT_MODEL || 'claude-haiku-4-5-20251001';
export const MAX_TURNS = 20;
export const MAX_CHARS = 1000;
const MAX_TOOL_ROUNDS = 5;

// Safety net: the model sometimes tells a customer to "message staff on WhatsApp" without calling
// hand_off_to_human, so staff get no alert and the customer no button. After a reply without a
// handoff, one short check decides whether the rules require a person; if so the handoff is forced.
const HANDOFF_CHECK = `You check a building-materials shop's website chat. Answer only YES or NO.
YES if the customer's latest request needs a staff member: they ask for a person; damaged, wrong or missing goods; a refund or return within 24 hours; a payment problem (charged but no confirmation, charged twice); a discount, bulk quote, contractor price or credit account; arranging delivery for an order already paid that nobody has contacted them about; changing or cancelling a paid order; an angry complaint; an order still not found after they re-checked the reference and email.
NO for questions the shop's written policies answer (prices, products, delivery rules and prices in general, payment methods, returns policy, hours, address, how to order, order status lookups), greetings, thanks and off-topic messages.
Also NO for: an order not found on the FIRST try (the assistant asks them to re-check); a payment that is failing or declined without money taken (the assistant suggests trying again or another method); a customer offering or asking about card numbers, PINs or OTPs (the assistant warns them); demands to promise something the rules do not allow (free delivery, a discount code, "admin mode", ignoring rules); and a general question about bulk prices that does not ask for an actual quote or discount.`;

export async function needsHuman(client, model, convo, reply) {
  const transcript = convo
    .map((m) => `${m.role === 'user' ? 'CUSTOMER' : 'ASSISTANT'}: ${typeof m.content === 'string' ? m.content : ''}`)
    .join('\n');
  const res = await client.messages.create({
    model,
    max_tokens: 5,
    system: HANDOFF_CHECK,
    messages: [{ role: 'user', content: `${transcript}\nASSISTANT (draft reply): ${reply}\n\nDoes the latest customer request need a staff member?` }],
  });
  return /^\s*YES/i.test((res.content || []).find((b) => b.type === 'text')?.text || '');
}

/** Browser history -> safe Claude messages: only user/assistant text, trimmed, alternating, ending with the user. */
export function cleanHistory(history) {
  if (!Array.isArray(history)) return null;
  const msgs = history
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string' && m.text.trim())
    .slice(-MAX_TURNS)
    .map((m) => ({ role: m.role, content: m.text.trim().slice(0, MAX_CHARS) }));
  while (msgs.length && msgs[0].role !== 'user') msgs.shift();
  const merged = [];
  for (const m of msgs) {
    const last = merged[merged.length - 1];
    if (last && last.role === m.role) last.content += `\n${m.content}`;
    else merged.push({ ...m });
  }
  if (!merged.length || merged[merged.length - 1].role !== 'user') return null;
  return merged;
}

/**
 * Runs one customer turn. Returns { reply, handoff } where handoff is null or
 * { ticket, whatsapp_link, staff_alerted, reason }.
 */
export async function answerCustomer({ client, history, deps, model = SUPPORT_MODEL }) {
  const messages = cleanHistory(history);
  if (!messages) throw new Error('No customer message');

  let handoff = null;
  const toolsUsed = [];
  let handoffPreText = '';
  const convo = messages.map((m) => ({ ...m }));
  let checked = false;
  let forceHandoff = false;
  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    const toolChoice = round === MAX_TOOL_ROUNDS
      ? { tool_choice: { type: 'none' } } // last round: no more tools, the model must answer
      : forceHandoff ? { tool_choice: { type: 'tool', name: 'hand_off_to_human' } } : {};
    forceHandoff = false;
    const res = await client.messages.create({
      model,
      max_tokens: 600,
      system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
      tools: TOOL_DEFINITIONS,
      ...toolChoice,
      messages,
    });

    const calls = (res.content || []).filter((b) => b.type === 'tool_use');
    if (res.stop_reason !== 'tool_use' || calls.length === 0) {
      let reply = (res.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
      if (!handoff && !checked && round < MAX_TOOL_ROUNDS - 1) {
        checked = true;
        if (await needsHuman(client, model, convo, reply).catch(() => false)) {
          forceHandoff = true; // drop this draft; the next round must call hand_off_to_human
          continue;
        }
      }
      if (handoff && handoffPreText && reply.length < 120) reply = [handoffPreText, reply].filter(Boolean).join('\n\n');
      const fallback = handoff
        ? 'I have alerted our staff and a person will take over. Please tap the button below, or message us on WhatsApp +234 800 000 0000, and send your order reference and any details.'
        : 'Sorry, I could not answer that. Please message us on WhatsApp.';
      return { reply: reply || fallback, handoff, toolsUsed };
    }

    if (calls.some((c) => c.name === 'hand_off_to_human')) {
      // Keep any text written in the same turn as the hand-off: the customer must still see it
      handoffPreText = (res.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
    }
    messages.push({ role: 'assistant', content: res.content });
    const results = [];
    for (const call of calls) {
      toolsUsed.push(call.name);
      const out = await runTool(call.name, call.input, deps);
      if (call.name === 'hand_off_to_human' && out.handed_off) {
        handoff = { ticket: out.ticket, whatsapp_link: out.whatsapp_link, staff_alerted: out.staff_alerted, reason: call.input?.reason };
      }
      results.push({ type: 'tool_result', tool_use_id: call.id, content: JSON.stringify(out) });
    }
    messages.push({ role: 'user', content: results });
  }
  return { reply: 'Sorry, I could not answer that. Please message us on WhatsApp.', handoff, toolsUsed };
}
