import { NextResponse } from 'next/server';
import { getItems } from '@/lib/zoho';
import catalogSnapshot from '@/data/zoho-catalog.json';
import { priceOrder, validateCustomer } from '@/lib/order';
import { generateRef } from '@/lib/utils';
import { signOrder, readPaystackJson, PaystackUnreachable } from '@/lib/paystack';

const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY || '';

class ServiceError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

/** Live Zoho prices only. The snapshot is for local development, never for charging in production. */
async function loadCatalog() {
  if (process.env.ZOHO_CLIENT_ID && process.env.ZOHO_REFRESH_TOKEN) {
    try {
      return await getItems();
    } catch (err) {
      console.error('[paystack/initialize] Zoho catalog unavailable:', err.message);
      throw new ServiceError('Prices are temporarily unavailable. Please try again shortly.', 503);
    }
  }
  if (process.env.NODE_ENV !== 'production') return catalogSnapshot.items;
  console.error('[paystack/initialize] Zoho credentials missing in production');
  throw new ServiceError('Checkout is temporarily unavailable.', 503);
}

/**
 * POST /api/paystack/initialize
 * Body: { customer, items: [{ item_id, quantity }] }
 * Prices, delivery and total are computed here. The cart is stored in the Paystack
 * transaction metadata so /verify can rebuild the order without trusting the browser.
 */
export async function POST(request) {
  try {
    if (!PAYSTACK_SECRET) {
      console.error('[paystack/initialize] PAYSTACK_SECRET_KEY is not set');
      return NextResponse.json({ error: 'Payments are not available yet.' }, { status: 503 });
    }

    const body = await request.json().catch(() => null);
    let customer;
    let order;
    try {
      customer = validateCustomer(body?.customer);
      order = priceOrder(body?.items, await loadCatalog(), customer);
    } catch (err) {
      if (err instanceof ServiceError) {
        return NextResponse.json({ error: err.message }, { status: err.status });
      }
      return NextResponse.json({ error: err.message }, { status: 400 });
    }

    const reference = generateRef();
    const orderMeta = {
      customer,
      cartItems: order.lines,
      expected_kobo: order.totalKobo,
      freeDelivery: order.freeDelivery,
    };
    // Only this server can make this signature, so a payment started elsewhere with our
    // public key and a made-up cart can never be recorded as an order.
    orderMeta.order_sig = signOrder(reference, orderMeta, PAYSTACK_SECRET);

    const res = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${PAYSTACK_SECRET}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: customer.email,
        amount: order.totalKobo,
        currency: 'NGN',
        reference,
        // Used only by the redirect fallback (when Paystack's popup script cannot load)
        callback_url: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://fubachventure.com'}/checkout/complete`,
        metadata: orderMeta,
      }),
    });

    const data = await readPaystackJson(res);
    if (!data.status) {
      console.error('[paystack/initialize] Paystack rejected:', data.message);
      return NextResponse.json({ error: 'Could not start payment. Please try again.' }, { status: 502 });
    }

    return NextResponse.json({
      reference,
      access_code: data.data.access_code,
      authorization_url: data.data.authorization_url,
      total: order.total,
    });
  } catch (err) {
    if (err instanceof PaystackUnreachable) {
      console.error('[paystack/initialize] Paystack unreachable:', err.message);
      return NextResponse.json({ error: 'We cannot reach our payment provider right now. Please try again in a few minutes.' }, { status: 502 });
    }
    console.error('[/api/paystack/initialize]', err.message);
    return NextResponse.json({ error: 'Payment initialization failed' }, { status: 500 });
  }
}
