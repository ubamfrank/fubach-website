'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useCart } from '@/components/cart/CartProvider';
import { SITE } from '@/lib/site';

/**
 * Where Paystack's hosted page sends the customer back after paying (redirect fallback only).
 * The webhook records the order anyway; this page confirms it and shows the usual success page.
 */
function Complete() {
  const params = useSearchParams();
  const router = useRouter();
  const { clearCart } = useCart();
  const reference = params.get('reference') || params.get('trxref') || '';
  const [message, setMessage] = useState('Confirming your payment…');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!reference) {
      setMessage('We could not find your payment reference.');
      setFailed(true);
      return;
    }
    let saved = {};
    try { saved = JSON.parse(sessionStorage.getItem('fubach_checkout') || '{}'); } catch { /* ignore */ }

    fetch('/api/paystack/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reference }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.verified) {
          clearCart();
          router.replace(`/order-success?ref=${encodeURIComponent(reference)}&name=${encodeURIComponent(saved.name || 'Customer')}&f=${saved.f || ''}`);
          return;
        }
        setMessage(data.message || `We could not confirm your order. Contact support with reference ${reference}.`);
        setFailed(true);
      })
      .catch(() => {
        setMessage(`We could not confirm your payment yet. If you were charged, your order is recorded automatically. Contact us with reference ${reference}. Please do not pay again.`);
        setFailed(true);
      });
  }, [reference, router, clearCart]);

  return (
    <div className="container" style={{ padding: 'var(--space-16) 0', textAlign: 'center' }}>
      <h1>{failed ? 'Order not confirmed yet' : 'Please wait'}</h1>
      <p style={{ margin: 'var(--space-4) auto', maxWidth: 520 }}>{message}</p>
      {failed && (
        <a href={SITE.whatsapp} className="btn btn-primary">Message us on WhatsApp</a>
      )}
      {failed && <p style={{ marginTop: 'var(--space-4)' }}><Link href="/">Back to the shop</Link></p>}
    </div>
  );
}

export default function CheckoutCompletePage() {
  return (
    <Suspense fallback={null}>
      <Complete />
    </Suspense>
  );
}
