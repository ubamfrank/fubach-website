import Link from 'next/link';
import InfoPage from '@/components/layout/InfoPage';
import { SITE } from '@/lib/site';
import { FREE_DELIVERY_FROM, FREE_DELIVERY_AREA } from '@/lib/order';
import { formatAmount } from '@/lib/utils';
import { safeJsonLd } from '@/lib/jsonld';

export const metadata = {
  title: 'How to Order & FAQ',
  description: 'How to order from Fubach Venture online or on WhatsApp, how payment and delivery work, and answers to common questions.',
  alternates: { canonical: '/faq' },
};

const FAQS = [
  {
    q: 'How do I pay?',
    a: 'You pay online through Paystack. Paystack shows the payment methods available to you, such as card and bank transfer.',
  },
  {
    q: 'How much is delivery?',
    a: `Delivery is free within ${FREE_DELIVERY_AREA} on orders of ₦${formatAmount(FREE_DELIVERY_FROM)} or more. For all other orders we agree the delivery price with you on WhatsApp after you pay, and you pay it to the driver after delivery. What you pay online is the price of your products.`,
  },
  {
    q: 'Can I collect from your shop?',
    a: `Yes. Choose "Pick up from our shop" at checkout. Collection is free at ${SITE.address}, and we tell you when your order is ready.`,
  },
  {
    q: 'Can I order on WhatsApp instead?',
    a: `Yes. Message ${SITE.whatsappDisplay} on WhatsApp with what you need and we will confirm the price and availability.`,
  },
  {
    q: 'Is the price on the website the price I pay?',
    a: 'Yes, for the products. No VAT is added. Delivery is free in some cases, and otherwise its price is agreed with you on WhatsApp.',
  },
  {
    q: 'What if an item is out of stock?',
    a: 'Items that are out of stock cannot be added to your order. If we find a problem after you pay, we will contact you for a replacement or a refund.',
  },
  {
    q: 'What if my order arrives damaged?',
    a: 'Tell us within 24 hours of purchase, with your order reference and a photo. All returns must be made within 24 hours of purchase. See Returns & Refunds for what happens next.',
  },
];

export default function FaqPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQS.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };

  return (
    <InfoPage title="How to Order & FAQ" intro="Order online in a few minutes, or message us on WhatsApp.">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />

      <h2>How to order online</h2>
      <ol>
        <li>Open <Link href="/products">Products</Link> and pick what you need. The price is on every item.</li>
        <li>Add items to your cart.</li>
        <li>Go to checkout, enter your name, email and phone number, and choose pick up or delivery. For delivery, add your address and WhatsApp number.</li>
        <li>Pay securely through Paystack.</li>
        <li>Pick up: we tell you when it is ready. Delivery: we agree the price on WhatsApp and you pay the driver after delivery.</li>
      </ol>

      <h2>Common questions</h2>
      {FAQS.map(({ q, a }) => (
        <details key={q}>
          <summary>{q}</summary>
          <p>{a}</p>
        </details>
      ))}

      <h2>Still need help?</h2>
      <p>
        Call <a href={`tel:${SITE.phoneTel}`}>{SITE.phoneDisplay}</a>, message us on <a href={SITE.whatsapp}>WhatsApp</a>,
        or email <a href={`mailto:${SITE.email}`}>{SITE.email}</a>.
      </p>
    </InfoPage>
  );
}
