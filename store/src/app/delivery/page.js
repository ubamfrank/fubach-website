import InfoPage from '@/components/layout/InfoPage';
import { SITE } from '@/lib/site';
import { FREE_DELIVERY_FROM, FREE_DELIVERY_AREA } from '@/lib/order';
import { formatAmount } from '@/lib/utils';

export const metadata = {
  title: 'Delivery',
  description: 'How delivery works for orders from Fubach Venture in Ajah, Lagos: fees, free delivery threshold, store pickup and large orders.',
  alternates: { canonical: '/delivery' },
};

export default function DeliveryPage() {
  return (
    <InfoPage
      title="Delivery"
      updated={SITE.updated}
      intro="We deliver building materials from our shop in Ajah, Lagos to your site or home."
    >
      <h2>Delivery fees</h2>
      <ul>
        <li>Within {FREE_DELIVERY_AREA}, on orders of ₦{formatAmount(FREE_DELIVERY_FROM)} or more: delivery is free.</li>
        <li>All other orders: we agree the delivery price with you on WhatsApp, based on where it is going and how big the order is. You pay it to the driver after delivery.</li>
        <li>Very large or special orders: the same, we agree the price with you directly.</li>
      </ul>
      <p>
        Delivery is not charged on the website. What you pay on Paystack is the price of your products. At checkout
        you choose pick up or delivery. If you choose delivery, you give us a WhatsApp number, we agree the delivery
        price with you there, and you pay the driver after delivery.
      </p>

      <h2>Collect from our shop</h2>
      <p>
        Choose &quot;Pick up from our shop&quot; at checkout and collect your order at {SITE.address}. Collection is free.
        We tell you when it is ready. Questions: <a href={SITE.whatsapp}>WhatsApp</a> or <a href={`tel:${SITE.phoneTel}`}>{SITE.phoneDisplay}</a>.
      </p>

      <h2>After you pay</h2>
      <p>
        After payment we contact you on WhatsApp to arrange the delivery: the price, when it will arrive and where to bring it.
        Please give a phone number that has WhatsApp and a delivery address that a driver can find, with a landmark
        if you can.
      </p>

      <h2>When your goods arrive</h2>
      <p>
        Check the products and quantities when they arrive. Returns must be reported within 24 hours of purchase, so if something is
        damaged or wrong, tell us straight away and see our <a href="/returns">Returns &amp; Refunds</a> page.
      </p>

      <h2>Outside Lagos</h2>
      <p>
        If your site is outside Lagos, <a href="/contact">contact us</a> before you order so we can quote the delivery.
      </p>
    </InfoPage>
  );
}
