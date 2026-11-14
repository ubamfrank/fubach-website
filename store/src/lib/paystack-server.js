import { tasks } from '@trigger.dev/sdk';
import { checkPaidTransaction, isValidReference, readPaystackJson } from '@/lib/paystack';

/**
 * Confirm a payment with Paystack and hand the order to Trigger.dev (-> Zoho Books).
 * Used by BOTH the browser verify route and the Paystack webhook. The Trigger.dev
 * idempotency key is the payment reference, so the order is recorded once no matter
 * which of the two arrives first, or how many times Paystack retries.
 *
 * Returns { result, message } where result is one of:
 *   recorded    - payment is good and the order was handed to Trigger.dev
 *   not_paid    - Paystack says it is not (yet) a successful payment
 *   mismatch    - paid, but amount/currency/cart do not match what we priced (needs a human)
 *   unrecorded  - paid and correct, but Trigger.dev is not configured
 *   unavailable - Paystack key missing
 * Network errors from Paystack or Trigger.dev throw (PaystackUnreachable for a non-JSON Paystack answer),
 * so callers can answer 5xx and get a retry.
 */
export async function recordPaidOrder(reference) {
  const secret = process.env.PAYSTACK_SECRET_KEY || '';
  if (!secret) {
    console.error('[paystack] PAYSTACK_SECRET_KEY is not set');
    return { result: 'unavailable', message: 'Payments are not available.' };
  }
  if (!isValidReference(reference)) return { result: 'not_paid', message: 'Invalid reference.' };

  const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${secret}` },
  });
  // Not JSON (e.g. a Cloudflare block page) throws PaystackUnreachable: callers answer "try again"
  const body = await readPaystackJson(res);

  const check = checkPaidTransaction(body?.status ? body.data : null, { secret, reference });
  if (!check.ok) {
    if (check.notPaid || !body?.status) return { result: 'not_paid', message: 'Payment was not completed.' };
    console.error('[paystack] PAID BUT MISMATCHED, needs manual review', { reference, reason: check.reason });
    return {
      result: 'mismatch',
      message: `We received your payment but could not match it to an order. Contact support with reference ${reference}.`,
    };
  }

  if (!process.env.TRIGGER_SECRET_KEY) {
    console.error('[paystack] PAID BUT NOT RECORDED: TRIGGER_SECRET_KEY is not set', { reference });
    return {
      result: 'unrecorded',
      message: `We received your payment but could not record the order. Contact support with reference ${reference}.`,
    };
  }

  // One order per payment. The key is Paystack's own reference (not the caller's string), so the
  // verify route and the webhook always share one key. It lasts 30 days; payments older than 4 days
  // are never auto-recorded, so a replayed old reference cannot create a second order.
  await tasks.trigger('process-payment', check.payload, {
    idempotencyKey: check.payload.paystackRef,
    idempotencyKeyTTL: '30d',
  });
  return { result: 'recorded', message: 'Order recorded.', amount: check.payload.amount };
}
