import Link from 'next/link';
import { ArrowRight, MessageCircle } from 'lucide-react';
import { FREE_DELIVERY_FROM, FREE_DELIVERY_AREA } from '@/lib/order';
import { formatAmount } from '@/lib/utils';
import styles from './HeroSection.module.css';

// Only facts that can be checked: the delivery rule is in checkout, the address is the shop's.
const FACTS = [
  { value: 'Free',        label: `Delivery in ${FREE_DELIVERY_AREA} on orders from ₦${formatAmount(FREE_DELIVERY_FROM)}` },
  { value: 'Pick up', label: 'Free from our shop, or delivery priced on WhatsApp' },
  { value: 'Paystack',    label: 'Pay by card or bank transfer' },
  { value: 'Ajah, Lagos', label: '1 Sample Street' },
];

export default function HeroSection() {
  return (
    <section className={styles.hero}>
      <div className={`container ${styles.content}`}>
        <h1 className={styles.headline}>
          Paints, POP and cement.
          <br />
          Prices on the page.
        </h1>
        <span className={styles.bar} aria-hidden="true" />

        <p className={styles.sub}>
          See what every product costs, pay online, and we deliver in Lagos. Prefer to talk? Order on WhatsApp.
        </p>

        <div className={styles.ctas}>
          <Link href="/products" className="btn btn-primary btn-lg" id="hero-shop-btn">
            Shop products
            <ArrowRight size={18} />
          </Link>
          <a
            href="https://wa.me/2348000000000?text=Hi!%20I%27d%20like%20a%20product%20quote."
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-outline btn-lg"
            id="hero-quote-btn"
          >
            <MessageCircle size={18} />
            Order on WhatsApp
          </a>
        </div>
      </div>

      <dl className={`container ${styles.facts}`}>
        {FACTS.map((fact) => (
          <div key={fact.label} className={styles.fact}>
            <dt className={styles.factValue}>{fact.value}</dt>
            <dd className={styles.factLabel}>{fact.label}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
