'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Phone, MessageCircle, ShoppingCart } from 'lucide-react';
import { useCart } from '@/components/cart/CartProvider';
import { SITE } from '@/lib/site';
import styles from './MobileActionBar.module.css';

// Pages where the bar would only get in the way of the task
const HIDDEN_ON = ['/cart', '/checkout', '/order-success'];

/** Phone-only bottom bar: call, WhatsApp, cart. Replaces the floating chat buttons on small screens. */
export default function MobileActionBar() {
  const pathname = usePathname();
  const { itemCount } = useCart();

  if (HIDDEN_ON.some((p) => pathname.startsWith(p))) return null;

  const whatsapp = `${SITE.whatsapp}?text=${encodeURIComponent("Hi Fubach Venture! I'd like to enquire about your products.")}`;

  return (
    <nav className={styles.bar} aria-label="Quick actions">
      <a href={`tel:${SITE.phoneTel}`} className={styles.item}>
        <Phone size={20} aria-hidden="true" />
        <span>Call</span>
      </a>
      <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={`${styles.item} ${styles.whatsapp}`}>
        <MessageCircle size={20} aria-hidden="true" />
        <span>WhatsApp</span>
      </a>
      <Link href="/cart" className={styles.item}>
        <span className={styles.cartIcon}>
          <ShoppingCart size={20} aria-hidden="true" />
          {itemCount > 0 && <span className={styles.count}>{itemCount > 99 ? '99+' : itemCount}</span>}
        </span>
        <span>Cart</span>
      </Link>
    </nav>
  );
}
