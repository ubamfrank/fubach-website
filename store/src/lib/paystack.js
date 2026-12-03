/**
 * Paystack checks shared by /api/paystack/verify (browser) and /api/paystack/webhook (Paystack).
 * Pure functions (Node crypto only) so they are unit tested with `npm test`.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { qualifiesForFreeDelivery } from './order.js';

const REFERENCE_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

/** Auto-record only payments made within this window (covers Paystack's 72h webhook retries). Older ones need a human. */
export const RECORD_WINDOW_MS = 4 * 24 * 60 * 60 * 1000;

/**
 * Canonical form of the order details we stored in Paystack metadata at initialize.
 * Only stable fields, in a fixed order, so the signature survives the JSON round trip.
 * Covers email, fulfilment, WhatsApp, address, name, phone and city.
 */
function orderCanonical(reference, meta) {
  const c = meta?.customer || {};
  const lines = (Array.isArray(meta?.cartItems) ? meta.cartItems : []).map((l) => [String(l.item_id), Number(l.price), Number(l.quantity)]);
  return JSON.stringify([String(reference), Number(meta?.expected_kobo), lines, c.email || '', c.fulfilment || '', c.whatsapp || '', c.address || '', c.name || '', c.phone || '', c.city || '']);
}

/**
 * Signature over the order details, made with the SECRET key at initialize.
 * Anyone can start a Paystack payment with our public key and write their own metadata;
 * only our server can produce this signature, so forged carts and amounts are refused.
 */
export function signOrder(reference, meta, secret) {
  return createHmac('sha256', secret).update(orderCanonical(reference, meta)).digest('hex');
}

function isOrderSigned(reference, meta, secret) {
  const sig = meta?.order_sig;
  if (!secret || typeof sig !== 'string' || !/^[a-f0-9]{64}$/.test(sig)) return false;
  const expected = Buffer.from(signOrder(reference, meta, secret), 'hex');
  const given = Buffer.from(sig, 'hex');
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export function isValidReference(reference) {
  return typeof reference === 'string' && REFERENCE_PATTERN.test(reference);
}

/** Webhook check: x-paystack-signature must be HMAC-SHA512 of the RAW body, keyed with the secret key. */
export function isValidSignature(rawBody, signature, secret) {
  if (!secret || typeof signature !== 'string' || !/^[a-f0-9]{128}$/i.test(signature)) return false;
  const expected = createHmac('sha512', secret).update(rawBody).digest();
  const given = Buffer.from(signature, 'hex');
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Decide whether a Paystack transaction (the `data` from /transaction/verify) is a clean,
 * complete payment for the order the server priced at initialize.
 * ok: true  -> payload ready for the Trigger.dev 'process-payment' task
 * ok: false -> reason; notPaid: true means "not paid (yet)", not a suspicious mismatch
 * reference: the reference the caller asked about. When given, it must equal Paystack's own
 * txn.reference exactly, so a case variant of a paid reference is never treated as a payment.
 */
export function checkPaidTransaction(txn, { secret, now = Date.now(), reference } = {}) {
  if (!txn || typeof txn !== 'object') return { ok: false, reason: 'No transaction data' };
  if (txn.status !== 'success') return { ok: false, notPaid: true, reason: `Payment status is ${txn.status}` };
  if (reference !== undefined && reference !== txn.reference) {
    return { ok: false, notPaid: true, reason: 'Requested reference does not match the verified transaction' };
  }

  const meta = txn.metadata && typeof txn.metadata === 'object' ? txn.metadata : {};
  const cartItems = Array.isArray(meta.cartItems) ? meta.cartItems : [];

  if (!isValidReference(txn.reference)) return { ok: false, reason: 'Missing or invalid reference' };
  if (txn.currency !== 'NGN') return { ok: false, reason: `Unexpected currency ${txn.currency}` };
  if (cartItems.length === 0) return { ok: false, reason: 'No cart stored with the payment' };
  if (!isOrderSigned(txn.reference, meta, secret)) {
    return { ok: false, reason: 'Order signature is missing or invalid (possible forged payment)' };
  }
  if (meta.expected_kobo !== txn.amount) {
    return { ok: false, reason: `Paid ${txn.amount} kobo but the order was priced at ${meta.expected_kobo}` };
  }
  const paidAt = Date.parse(txn.paid_at);
  if (!Number.isFinite(paidAt) || now - paidAt > RECORD_WINDOW_MS) {
    return { ok: false, reason: `Payment is too old to record automatically (outside the ${RECORD_WINDOW_MS / 86400000}-day window)` };
  }

  // Worked out again from the signed cart and address, never read from meta.freeDelivery
  // (that field is not covered by the signature).
  const subtotal = cartItems.reduce((sum, l) => sum + Number(l.price) * Number(l.quantity), 0);

  return {
    ok: true,
    payload: {
      customer: meta.customer,
      cartItems,
      paystackRef: txn.reference,
      amount: txn.amount / 100,
      paidAt: txn.paid_at || new Date().toISOString(),
      freeDelivery: qualifiesForFreeDelivery(subtotal, meta.customer),
    },
  };
}

/** Paystack could not be reached properly (e.g. its Cloudflare sent an HTML block page). Safe to retry. */
export class PaystackUnreachable extends Error {
  constructor(status, ray) {
    super(`Paystack answered ${status} without JSON${ray ? ` (cf-ray ${ray})` : ''}`);
    this.name = 'PaystackUnreachable';
    this.status = status;
  }
}

/**
 * Read a Paystack API answer. JSON (including Paystack's own 4xx errors) is returned as data;
 * anything else throws PaystackUnreachable with the status and Cloudflare ray id, never the body.
 */
export async function readPaystackJson(res) {
  const text = await res.text();
  const isJson = /json/i.test(res.headers.get('content-type') || '');
  if (isJson && res.status < 500) {
    try {
      return JSON.parse(text);
    } catch {
      // fall through: malformed JSON is treated like any other unreadable answer
    }
  }
  throw new PaystackUnreachable(res.status, res.headers.get('cf-ray'));
}
