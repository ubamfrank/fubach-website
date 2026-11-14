import InfoPage from '@/components/layout/InfoPage';
import { SITE } from '@/lib/site';

export const metadata = {
  title: 'Terms of Service',
  description: 'The terms for ordering from Fubach Venture: prices, payment, delivery, availability and returns.',
  alternates: { canonical: '/terms' },
};

export default function TermsPage() {
  return (
    <InfoPage
      title="Terms of Service"
      updated={SITE.updated}
      intro={`These terms apply when you order from ${SITE.name}, a trading brand of ${SITE.legalName} (${SITE.rcNumber}), ${SITE.address}.`}
    >
      <h2>Prices and payment</h2>
      <ul>
        <li>Prices are in Nigerian naira (₦). No VAT is added.</li>
        <li>You pay online through Paystack. Your order is accepted when your payment is confirmed.</li>
        <li>Prices come from our stock system and can change. The price you see at checkout is the price you pay for the products.</li>
        <li>Delivery is not charged on the website. Pick up from our shop is free. Delivery is free in the cases on our Delivery page; otherwise its price is agreed with you on WhatsApp and paid to the driver after delivery.</li>
      </ul>

      <h2>Availability</h2>
      <p>
        Products are sold while stock lasts. If an item you paid for turns out to be unavailable, we will tell you and either
        offer a replacement or refund you.
      </p>

      <h2>Delivery and returns</h2>
      <p>
        Delivery is explained on our <a href="/delivery">Delivery</a> page. Problems and refunds are explained on our{' '}
        <a href="/returns">Returns &amp; Refunds</a> page, including the rule that all returns must be made within 24 hours of purchase. Both are part of these terms.
      </p>

      <h2>Product information</h2>
      <p>
        We take care to describe and price products correctly. If we find a mistake in a price or description, we will contact
        you before we process your order and you can accept the corrected order or cancel it for a full refund.
      </p>

      <h2>Your information</h2>
      <p>
        How we use your personal information is explained in our <a href="/privacy">Privacy Policy</a>.
      </p>

      <h2>Liability</h2>
      <p>
        Nothing in these terms limits your rights under Nigerian consumer law. Beyond that, our responsibility for an order
        is limited to the price you paid for it.
      </p>

      <h2>Governing law</h2>
      <p>These terms are governed by the laws of Nigeria. Disputes are handled in the courts of Lagos State.</p>

      <h2>Contact</h2>
      <p>
        Questions about these terms: <a href={`mailto:${SITE.email}`}>{SITE.email}</a> or <a href={`tel:${SITE.phoneTel}`}>{SITE.phoneDisplay}</a>.
      </p>
    </InfoPage>
  );
}
