import { BadgeDollarSign, ShieldCheck, Truck, MapPin, HeartHandshake } from 'lucide-react';
import { SITE } from '@/lib/site';
import { FREE_DELIVERY_FROM, FREE_DELIVERY_AREA } from '@/lib/order';
import { formatAmount } from '@/lib/utils';
import styles from './WhyChooseUs.module.css';

// Every line here is backed by the site itself: prices, checkout, delivery rule, policies, address.
const FEATURES = [
  {
    icon: BadgeDollarSign,
    title: 'Prices on every product',
    description: 'See what each item costs before you order. No VAT is added.',
    color: '#f26a1b',
  },
  {
    icon: ShieldCheck,
    title: 'Pay securely online',
    description: 'Pay through Paystack by card or bank transfer, or order on WhatsApp.',
    color: '#f26a1b',
  },
  {
    icon: Truck,
    title: 'Delivery arranged on WhatsApp',
    description: `Free in ${FREE_DELIVERY_AREA} on orders from ₦${formatAmount(FREE_DELIVERY_FROM)}. Otherwise we agree the price on WhatsApp and you pay the driver. Or pick up free from our shop.`,
    color: '#f26a1b',
  },
  {
    icon: MapPin,
    title: 'A real shop in Ajah',
    description: `${SITE.address}. Visit us or call ${SITE.phoneDisplay}.`,
    color: '#f26a1b',
  },
  {
    icon: HeartHandshake,
    title: 'Problem with your order?',
    description: 'Tell us within 24 hours of purchase and we will sort it out.',
    color: '#f26a1b',
  },
];

export default function WhyChooseUs() {
  return (
    <section className={`section ${styles.section}`}>
      <div className="container">
        <div className={styles.header}>
          <p className="section-label">Why Fubach?</p>
          <h2 className={styles.title}>Why order from Fubach Venture</h2>
          <p className={styles.sub}>
            A building-materials shop in Ajah, Lagos, with clear prices, online payment and delivery.
          </p>
        </div>

        <div className={styles.grid}>
          {FEATURES.map((feat, i) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className={`card ${styles.card}`}
                style={{ animationDelay: `${i * 80}ms` }}
              >
                <div
                  className={styles.iconWrap}
                  style={{ background: `${feat.color}14`, border: `1px solid ${feat.color}30` }}
                >
                  <Icon size={22} style={{ color: feat.color }} strokeWidth={1.8} />
                </div>
                <h3 className={styles.cardTitle}>{feat.title}</h3>
                <p className={styles.cardDesc}>{feat.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
