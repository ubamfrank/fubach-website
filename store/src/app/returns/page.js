import InfoPage from '@/components/layout/InfoPage';
import { SITE } from '@/lib/site';

export const metadata = {
  title: 'Returns & Refunds',
  description: 'Returns at Fubach Venture must be made within 24 hours of purchase. What to do if an item arrives damaged or wrong, and how refunds work.',
  alternates: { canonical: '/returns' },
};

export default function ReturnsPage() {
  return (
    <InfoPage
      title="Returns & Refunds"
      updated={SITE.updated}
      intro="Any return must be made within 24 hours of purchase. If something is wrong with your order, contact us inside that time and we will sort it out."
    >
      <h2>The 24-hour rule</h2>
      <p>
        All returns, whether the item is damaged, wrong, missing or you changed your mind, must be reported to us
        within 24 hours of purchase. Requests after that cannot be accepted.
      </p>

      <h2>Damaged, wrong or missing items</h2>
      <p>Contact us within 24 hours of purchase. Send us:</p>
      <ul>
        <li>your order reference (it starts with FV-),</li>
        <li>a photo of the problem, and</li>
        <li>what you ordered and what you received.</li>
      </ul>
      <p>
        We check each case and, where the fault is ours, we replace the item or refund you.
      </p>

      <h2>Changing your mind</h2>
      <p>
        Unopened, unused products in their original packaging can be returned by agreement, within 24 hours of purchase.
        Contact us first. Paint, cement, POP and other mixed or opened products cannot be returned once opened, because we cannot resell them.
      </p>

      <h2>How refunds are paid</h2>
      <p>
        Approved refunds go back to the payment method you used on Paystack. The time it takes depends on your bank or card provider.
      </p>

      <h2>How to reach us</h2>
      <ul>
        <li>WhatsApp: <a href={SITE.whatsapp}>{SITE.whatsappDisplay}</a></li>
        <li>Phone: <a href={`tel:${SITE.phoneTel}`}>{SITE.phoneDisplay}</a></li>
        <li>Email: <a href={`mailto:${SITE.email}`}>{SITE.email}</a></li>
      </ul>
    </InfoPage>
  );
}
