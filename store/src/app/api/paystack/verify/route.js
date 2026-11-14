import { NextResponse } from 'next/server';
import { isValidReference, PaystackUnreachable } from '@/lib/paystack';
import { recordPaidOrder } from '@/lib/paystack-server';

const HTTP = { recorded: 200, not_paid: 400, mismatch: 409, unrecorded: 500, unavailable: 503 };

/**
 * POST /api/paystack/verify  { reference }
 * Called by the browser right after the Paystack popup succeeds. The webhook does the same
 * job if the browser never gets here; both record the order once (same idempotency key).
 */
export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    const reference = body?.reference;
    if (!isValidReference(reference)) {
      return NextResponse.json({ error: 'A valid reference is required' }, { status: 400 });
    }

    const { result, message, amount } = await recordPaidOrder(reference);
    if (result === 'recorded') {
      return NextResponse.json({ verified: true, reference, amount });
    }
    return NextResponse.json({ verified: false, message }, { status: HTTP[result] || 500 });
  } catch (err) {
    if (err instanceof PaystackUnreachable) {
      // The card may already be charged: never say "failed". The webhook records the order once Paystack is reachable.
      console.error('[paystack/verify] Paystack unreachable:', err.message);
      return NextResponse.json({
        verified: false,
        message: 'We could not confirm your payment with Paystack yet. If you were charged, your order will be recorded automatically and you will get your invoice by email. Please do not pay again.',
      }, { status: 503 });
    }
    console.error('[/api/paystack/verify]', err.message);
    return NextResponse.json({ error: 'Verification failed' }, { status: 500 });
  }
}
