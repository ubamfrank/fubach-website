'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, CreditCard, Lock } from 'lucide-react';
import { useCart } from '@/components/cart/CartProvider';
import { useToast } from '@/components/ui/ToastProvider';
import { formatAmount } from '@/lib/utils';
import { qualifiesForFreeDelivery, validateCustomer, FREE_DELIVERY_FROM, FREE_DELIVERY_AREA } from '@/lib/order';
import { SITE } from '@/lib/site';
import styles from './CheckoutPage.module.css';

export default function CheckoutPage() {
  const { items, subtotal, clearCart } = useCart();
  const { success, error: toastError } = useToast();
  const router = useRouter();

  const [form, setForm] = useState({
    name: '', email: '', phone: '', fulfilment: '', whatsapp: '', address: '', city: '',
  });
  const [agreed, setAgreed] = useState(false);
  const [paying,  setPaying] = useState(false);

  // Delivery is agreed on WhatsApp after payment, so the online total is the products only
  const freeDelivery = qualifiesForFreeDelivery(subtotal, form);
  const total        = subtotal;

  function handleChange(e) {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  }

  function validate() {
    // Same rules the server applies before it will start a payment
    try {
      validateCustomer(form);
    } catch (e) {
      return e.message;
    }
    if (!agreed) return 'Please accept the terms and conditions.';
    return null;
  }

  async function handlePayWithPaystack() {
    const err = validate();
    if (err) { toastError('Validation Error', err); return; }

    setPaying(true);

    try {
      // The server prices the order from Zoho. We send only ids and quantities.
      const initRes = await fetch('/api/paystack/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer: form,
          items: items.map((i) => ({ item_id: i.item_id, quantity: i.quantity })),
        }),
      });
      const init = await initRes.json();
      if (!initRes.ok) {
        toastError('Payment Error', init.error || 'Could not start payment. Please try again.');
        setPaying(false);
        return;
      }

      if (!window.PaystackPop) {
        try {
          await new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://js.paystack.co/v2/inline.js';
            script.onload = resolve;
            script.onerror = reject;
            document.head.appendChild(script);
          });
        } catch {
          // The popup script is blocked on some networks (Paystack's Cloudflare). Fall back to
          // Paystack's hosted page, which sends the customer back to /checkout/complete.
          if (init.authorization_url) {
            try {
              sessionStorage.setItem('fubach_checkout', JSON.stringify({ name: form.name, f: form.fulfilment }));
            } catch { /* private mode: the success page just shows a generic greeting */ }
            window.location.assign(init.authorization_url);
            return;
          }
          throw new Error('Paystack script blocked and no hosted page available');
        }
      }

      const popup = new window.PaystackPop();
      popup.resumeTransaction(init.access_code, {
        onSuccess: async (transaction) => {
          const reference = transaction.reference || init.reference;
          try {
            const verifyRes = await fetch('/api/paystack/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ reference }),
            });
            const verifyData = await verifyRes.json();

            if (verifyData.verified) {
              clearCart();
              success('Payment Successful!', `Order confirmed. Ref: ${reference}`);
              router.push(`/order-success?ref=${reference}&name=${encodeURIComponent(form.name)}&f=${form.fulfilment}`);
              return;
            }
            toastError('Order Not Confirmed', verifyData.message || `Contact support with reference ${reference}.`);
          } catch (e) {
            console.error(e);
            toastError('Order Not Confirmed', `We could not confirm your order. Contact support with reference ${reference}.`);
          }
          setPaying(false);
        },
        onCancel: () => setPaying(false),
      });
    } catch (e) {
      console.error(e);
      toastError('Payment Error', 'Could not initialize payment. Please try again.');
      setPaying(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className={styles.wrapper}>
        <div className="container">
          <div className={styles.emptyState}>
            <h1>No items to checkout</h1>
            <Link href="/products" className="btn btn-primary" id="checkout-browse-btn">Browse Products</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.wrapper}>
      <div className="container">
        <div className={styles.header}>
          <Link href="/cart" className={styles.backLink} id="checkout-back-btn">
            <ArrowLeft size={16} /> Back to Cart
          </Link>
          <h1 className={styles.title}>Checkout</h1>
        </div>

        <div className={styles.layout}>
          {/* Form */}
          <form className={styles.form} onSubmit={(e) => { e.preventDefault(); handlePayWithPaystack(); }}>
            <div className={`card ${styles.formCard}`}>
              <h2 className={styles.formTitle}>Your Details</h2>

              <div className="field">
                <label className="label" htmlFor="checkout-name">Full Name</label>
                <input
                  className="input"
                  id="checkout-name"
                  name="name"
                  type="text"
                  placeholder="John Doe"
                  value={form.name}
                  onChange={handleChange}
                  required
                  autoComplete="name"
                />
              </div>

              <div className={styles.row}>
                <div className="field">
                  <label className="label" htmlFor="checkout-email">Email Address</label>
                  <input
                    className="input"
                    id="checkout-email"
                    name="email"
                    type="email"
                    placeholder="john@example.com"
                    value={form.email}
                    onChange={handleChange}
                    required
                    autoComplete="email"
                  />
                </div>
                <div className="field">
                  <label className="label" htmlFor="checkout-phone">Phone Number</label>
                  <input
                    className="input"
                    id="checkout-phone"
                    name="phone"
                    type="tel"
                    placeholder="0803 000 0000"
                    value={form.phone}
                    onChange={handleChange}
                    required
                    autoComplete="tel"
                  />
                  <p className={styles.fieldHint}>We call this number about your order.</p>
                </div>
              </div>
            </div>

            {/* Pick up or delivery */}
            <fieldset className={`card ${styles.formCard} ${styles.fulfilment}`}>
              <legend className={styles.formTitle}>How do you want to get your order?</legend>

              <label className={`${styles.option} ${form.fulfilment === 'pickup' ? styles.optionActive : ''}`}>
                <input type="radio" name="fulfilment" value="pickup" checked={form.fulfilment === 'pickup'} onChange={handleChange} />
                <span>
                  <strong>Pick up from our shop (free)</strong>
                  <small>{SITE.address}. We tell you when your order is ready to collect.</small>
                </span>
              </label>

              <label className={`${styles.option} ${form.fulfilment === 'delivery' ? styles.optionActive : ''}`}>
                <input type="radio" name="fulfilment" value="delivery" checked={form.fulfilment === 'delivery'} onChange={handleChange} />
                <span>
                  <strong>Delivery</strong>
                  <small>
                    We agree the delivery price with you on WhatsApp after payment. You pay it to the driver after delivery.
                    Free within {FREE_DELIVERY_AREA} on orders from ₦{formatAmount(FREE_DELIVERY_FROM)}.
                  </small>
                </span>
              </label>

              {form.fulfilment === 'delivery' && (
                <div className={styles.deliveryFields}>
                  <div className="field">
                    <label className="label" htmlFor="checkout-whatsapp">WhatsApp Number</label>
                    <input
                      className="input"
                      id="checkout-whatsapp"
                      name="whatsapp"
                      type="tel"
                      placeholder="0803 000 0000"
                      value={form.whatsapp}
                      onChange={handleChange}
                      required
                      autoComplete="tel"
                    />
                    <p className={styles.fieldHint}>We message you here to agree the delivery price and time. Outside Nigeria? Start with + and your country code.</p>
                  </div>

                  <div className="field">
                    <label className="label" htmlFor="checkout-address">Delivery Address</label>
                    <input
                      className="input"
                      id="checkout-address"
                      name="address"
                      type="text"
                      placeholder="Street, area and a landmark"
                      value={form.address}
                      onChange={handleChange}
                      required
                      autoComplete="street-address"
                    />
                  </div>

                  <div className="field">
                    <label className="label" htmlFor="checkout-city">City / Area</label>
                    <input
                      className="input"
                      id="checkout-city"
                      name="city"
                      type="text"
                      placeholder="Ajah, Lagos"
                      value={form.city}
                      onChange={handleChange}
                    />
                  </div>
                </div>
              )}
            </fieldset>

            {/* Terms */}
            <label className={styles.termsLabel} htmlFor="checkout-terms">
              <input
                type="checkbox"
                id="checkout-terms"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
              />
              <span>
                I agree to the{' '}
                <Link href="/terms">Terms of Service</Link>
                {' '}and{' '}
                <Link href="/privacy">Privacy Policy</Link>
              </span>
            </label>

            <button
              type="submit"
              className={`btn btn-primary btn-lg ${styles.payBtn}`}
              disabled={paying}
              id="pay-now-btn"
            >
              {paying ? (
                <>Processing…</>
              ) : (
                <>
                  <Lock size={16} />
                  Pay ₦{formatAmount(total)} Securely
                  <CreditCard size={16} />
                </>
              )}
            </button>

            <p className={styles.paystackNote}>
              🔒 Payment secured by Paystack. Your card details are never stored.
            </p>
          </form>

          {/* Order summary sidebar */}
          <aside className={`card ${styles.orderSummary}`}>
            <h2 className={styles.summaryTitle}>Your Order</h2>

            <div className={styles.orderItems}>
              {items.map((item) => (
                <div key={item.id} className={styles.orderItem}>
                  <div className={styles.orderItemInfo}>
                    <p className={styles.orderItemName}>{item.name}</p>
                    <p className={styles.orderItemQty}>× {item.quantity}</p>
                  </div>
                  <p className={styles.orderItemPrice}>₦{formatAmount(item.price * item.quantity)}</p>
                </div>
              ))}
            </div>

            <div className={styles.orderTotals}>
              <div className={styles.orderRow}>
                <span>Subtotal</span>
                <span>₦{formatAmount(subtotal)}</span>
              </div>
              <div className={styles.orderRow}>
                <span>{form.fulfilment === 'pickup' ? 'Pick up' : 'Delivery'}</span>
                <span>
                  {form.fulfilment === 'pickup' ? 'Free' : freeDelivery ? 'FREE' : form.fulfilment === 'delivery' ? 'Paid to driver' : 'Choose an option'}
                </span>
              </div>
              <p className={styles.summaryNote}>
                {form.fulfilment === 'pickup' && 'You collect your order from our shop in Ajah. We tell you when it is ready.'}
                {form.fulfilment === 'delivery' && (freeDelivery
                  ? `Free delivery within ${FREE_DELIVERY_AREA}. We contact you on WhatsApp to arrange the time.`
                  : 'You pay for the products now. We agree the delivery price on WhatsApp, and you pay it to the driver after delivery.')}
                {!form.fulfilment && 'Choose pick up or delivery.'}
              </p>
            </div>

            <div className={styles.orderDivider} />

            <div className={`${styles.orderRow} ${styles.orderTotal}`}>
              <span>Total</span>
              <span className={styles.totalAmt}>₦{formatAmount(total)}</span>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
