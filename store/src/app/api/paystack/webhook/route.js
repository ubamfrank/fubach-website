import { NextResponse } from 'next/server';
import { isValidSignature } from '@/lib/paystack';
import { recordPaidOrder } from '@/lib/paystack-server';

/**
 * POST /api/paystack/webhook  (set this URL in Paystack: Settings -> API Keys & Webhooks)
 *
 * Records paid orders even when the customer closes the browser before /verify runs.
 * - Rejects anything without a valid x-paystack-signature (HMAC SHA512 of the raw body, secret key)
 * - Re-checks the payment with Paystack before recording (never trusts the webhook body alone)
 * - Answers 200 for anything handled or deliberately ignored, 500 for temporary failures
 *   so Paystack retries (live: every 3 min x4, then hourly for 72h)
 */
export async function POST(request) {
  const raw = await request.text();
  const signature = request.headers.get('x-paystack-signature');

  if (!isValidSignature(raw, signature, process.env.PAYSTACK_SECRET_KEY || '')) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  // Only successful charges create orders. Everything else is acknowledged and ignored for now.
  if (event?.event !== 'charge.success') {
    return NextResponse.json({ received: true, ignored: event?.event || 'unknown' });
  }

  const reference = event?.data?.reference;
  try {
    const { result } = await recordPaidOrder(reference);
    if (result === 'unrecorded' || result === 'unavailable') {
      // Paid but we cannot record it right now: ask Paystack to try again later
      return NextResponse.json({ received: true, result }, { status: 500 });
    }
    // recorded, not_paid, mismatch (mismatch is logged loudly for a human)
    return NextResponse.json({ received: true, result });
  } catch (err) {
    console.error('[/api/paystack/webhook]', reference, err.message);
    return NextResponse.json({ received: false }, { status: 500 });
  }
}
