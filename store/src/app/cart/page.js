'use client';

import Link from 'next/link';
import { Trash2, Plus, Minus, ShoppingBag, ArrowRight } from 'lucide-react';
import { useCart } from '@/components/cart/CartProvider';
import { formatAmount } from '@/lib/utils';
import { FREE_DELIVERY_FROM, FREE_DELIVERY_AREA } from '@/lib/order';
import styles from './CartPage.module.css';

export default function CartPage() {
  const { items, itemCount, subtotal, updateQuantity, removeItem } = useCart();

  if (items.length === 0) {
    return (
      <div className={styles.wrapper}>
        <div className="container">
          <div className={styles.empty}>
            <div className={styles.emptyIcon}>
              <ShoppingBag size={48} strokeWidth={1.2} />
            </div>
            <h1 className={styles.emptyTitle}>Your cart is empty</h1>
            <p className={styles.emptyDesc}>
              Browse our range of building materials and paints.
            </p>
            <Link href="/products" className="btn btn-primary btn-lg" id="cart-browse-btn">
              Browse Products <ArrowRight size={18} />
            </Link>
          </div>
        </div>
      </div>
    );
  }


  return (
    <div className={styles.wrapper}>
      <div className="container">
        <div className={styles.header}>
          <h1 className={styles.title}>Shopping Cart</h1>
          <p className={styles.count}>{itemCount} {itemCount === 1 ? 'item' : 'items'}</p>
        </div>

        <div className={styles.layout}>
          {/* Items list */}
          <div className={styles.items}>
            {items.map((item) => (
              <div key={item.id} className={`card ${styles.item}`}>
                {/* Icon placeholder */}
                <div className={styles.itemImage}>
                  <ShoppingBag size={24} style={{ color: 'var(--gold-500)', opacity: 0.5 }} />
                </div>

                <div className={styles.itemInfo}>
                  <h3 className={styles.itemName}>{item.name}</h3>
                  {item.unit && <p className={styles.itemUnit}>Per: {item.unit}</p>}
                  <p className={styles.itemPrice}>₦{formatAmount(item.price)}</p>
                </div>

                <div className={styles.itemControls}>
                  {/* Quantity */}
                  <div className={styles.qty}>
                    <button
                      className={styles.qtyBtn}
                      onClick={() => updateQuantity(item.id, item.quantity - 1)}
                      aria-label="Decrease quantity"
                      id={`qty-dec-${item.id}`}
                    >
                      <Minus size={13} />
                    </button>
                    <span className={styles.qtyVal} aria-live="polite">{item.quantity}</span>
                    <button
                      className={styles.qtyBtn}
                      onClick={() => updateQuantity(item.id, item.quantity + 1)}
                      aria-label="Increase quantity"
                      id={`qty-inc-${item.id}`}
                    >
                      <Plus size={13} />
                    </button>
                  </div>

                  {/* Line total */}
                  <p className={styles.lineTotal}>
                    ₦{formatAmount(item.price * item.quantity)}
                  </p>

                  {/* Remove */}
                  <button
                    className={styles.removeBtn}
                    onClick={() => removeItem(item.id)}
                    aria-label={`Remove ${item.name} from cart`}
                    id={`remove-${item.id}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Order summary */}
          <aside className={`card ${styles.summary}`}>
            <h2 className={styles.summaryTitle}>Order Summary</h2>

            <div className={styles.summaryRows}>
              <div className={styles.summaryRow}>
                <span>Subtotal ({itemCount} items)</span>
                <span>₦{formatAmount(subtotal)}</span>
              </div>
              <div className={styles.summaryRow}>
                <span>Delivery</span>
                <span>Agreed on WhatsApp</span>
              </div>
              <p className={styles.freeNote}>
                Free delivery within {FREE_DELIVERY_AREA} on orders from ₦{formatAmount(FREE_DELIVERY_FROM)}.
                Otherwise we agree the delivery price with you on WhatsApp after you pay.
                {subtotal < FREE_DELIVERY_FROM && ` Add ₦${formatAmount(FREE_DELIVERY_FROM - subtotal)} more to qualify.`}
              </p>
            </div>

            <div className={styles.divider} />

            <div className={`${styles.summaryRow} ${styles.totalRow}`}>
              <span>Total to pay now</span>
              <span className={styles.totalAmount}>₦{formatAmount(subtotal)}</span>
            </div>

            <Link href="/checkout" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: '16px' }} id="proceed-checkout-btn">
              Proceed to Checkout <ArrowRight size={16} />
            </Link>

            <Link href="/products" className="btn btn-ghost btn-sm" style={{ width: '100%', justifyContent: 'center', marginTop: '8px' }} id="continue-shopping-btn">
              ← Continue Shopping
            </Link>

            <div className={styles.secureNote}>
              <span>🔒</span>
              <span>Secured by Paystack</span>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
