import Link from 'next/link';
import { formatAmount, slugify } from '@/lib/utils';
import { pick } from './pick';

export const meta = {
  slug: 'pop-cement-market-lagos',
  title: 'POP Cement Market in Lagos: What Buyers Should Know',
  description: 'POP cement market in Lagos explained: product types, what Fubach lists in Ajah, what to compare between sellers, and what we could not verify.',
  published: '2026-10-21',
  faqs: () => [
    {
      q: 'Is there one standard POP cement in Lagos, or are there different types?',
      a: 'We found no Nigerian standard that settles this for Lagos buyers. The Indian standard IS 2547 (Part 1) describes gypsum plaster in several types, which shows the product is not always one thing. Ask the seller for the exact product name and check with your installer.',
    },
    {
      q: 'What should I check when comparing POP cement quotes from different shops?',
      a: 'Compare the same product name, bag size and quantity. Ask if delivery or offloading is included and if the bag is in stock today.',
    },
    {
      q: 'Does Fubach Venture sell POP cement to buyers in Lekki and Sangotedo, and how is delivery handled?',
      a: 'Yes, you can order online or on WhatsApp. Delivery is free within Ajah on orders of ₦1,000,000 or more. Other delivery is priced on WhatsApp by destination and order size, and you pay the driver after delivery.',
    },
    {
      q: 'Is a cheaper POP cement bag a worse product?',
      a: 'Not necessarily, and not necessarily better either. The price alone does not tell you quality. Ask your installer and test a small mix first.',
    },
    {
      q: 'Can I return POP cement if I open the bag and change my mind?',
      a: 'No. Opened or mixed POP cannot be returned. Report any problem within 24 hours of purchase.',
    },
  ],
};

export default function Post({ catalog }) {
  const aliko = pick(catalog, /aliko/i);
  const whiteGips = pick(catalog, /white gips/i);
  const link = (p) => `/products/${p.id}--${slugify(p.name)}`;

  return (
    <>
      <p>
        <strong>Short answer:</strong> Fubach Venture lists Aliko Gips Cement
        {aliko ? <> at ₦{formatAmount(aliko.price)}</> : null} at the time of writing (check today&apos;s price).
        {whiteGips && whiteGips.available === false ? (
          <> Its other POP item, POP Cement New (White Gips) 40kg, is currently listed as unavailable.</>
        ) : null}{' '}
        We found no reliable survey of the POP cement market in Lagos, so before you buy anywhere, check the exact product, bag size,
        stock and delivery terms.
      </p>

      <h2>How the POP cement market in Lagos works for buyers</h2>
      <p>
        &quot;POP cement&quot; is the everyday name for gypsum plaster powder. POP stands for plaster of Paris. Gypsum is the mineral it is
        made from. You mix the powder with water to make a plaster. For background on the material, see{' '}
        <a href="https://en.wikipedia.org/wiki/Gypsum_plaster" target="_blank" rel="noopener noreferrer">gypsum plaster on Wikipedia</a>.
      </p>
      <p>
        We looked for a public survey of Lagos POP sellers and prices. We found nothing reliable. So this guide gives no market shares, no
        seller counts and no &quot;average price&quot;. Anyone quoting those without a source is guessing.
      </p>
      <p>What this guide does cover is simple. It covers the types of product, what Fubach lists, and what is still unknown.</p>
      <p>
        For live prices and a bag count, see our guides on <Link href="/blog/pop-cement-price-lagos">POP cement price in Lagos</Link> and{' '}
        <Link href="/blog/how-many-bags-of-pop-cement">how many bags of POP cement you need</Link>.
      </p>

      <h2>Product types and what Fubach lists</h2>
      <p>
        Gypsum plaster is not always one single product. The Indian standard{' '}
        <a href="https://infralens.in/code/IS-2547-Part-1-2000" target="_blank" rel="noopener noreferrer">IS 2547 (Part 1)</a> describes
        several types. This is an Indian standard, not a Nigerian rule, and we cite it only to show that the name on a bag may not tell the
        full story.
      </p>
      <p>
        Here are the two POP items Fubach lists. Prices are taken from the site at the time of writing (check today&apos;s price) and link
        to each product page.
      </p>
      <table>
        <thead><tr><th>Product</th><th>Price</th><th>Pack as listed</th><th>Availability</th></tr></thead>
        <tbody>
          {aliko ? (
            <tr>
              <td><Link href={link(aliko)}>Aliko Gips Cement</Link></td>
              <td>₦{formatAmount(aliko.price)}</td>
              <td>40kg bag</td>
              <td>{aliko.available === false ? 'Currently unavailable' : 'In stock when checked'}</td>
            </tr>
          ) : null}
          {whiteGips ? (
            <tr>
              <td><Link href={link(whiteGips)}>POP Cement New (White Gips) 40kg</Link></td>
              <td>₦{formatAmount(whiteGips.price)}</td>
              <td>40kg bag</td>
              <td>{whiteGips.available === false ? 'Currently unavailable' : 'In stock when checked'}</td>
            </tr>
          ) : null}
        </tbody>
      </table>
      <p>See the full range on our <Link href="/products">products page</Link>.</p>
      <p>
        Some things we do not know. We have not confirmed who makes each product, and we do not know what &quot;NEW&quot; in the second name
        means. So we do not rank the two or say either is better for a given job. Your installer is the right person to advise on that.
      </p>

      <h2>What to compare between POP cement sellers</h2>
      <p>
        Make sure you compare the same product name, the same bag size and the same quantity. A quote for a 40kg bag and a quote for a
        smaller bag are not the same price. Then ask two more things. Does the price include delivery or offloading? And is the bag in
        stock today?
      </p>
      <p>
        A lower asking price does not tell you about quality or safety. Ask your installer, and test a small mix first. Wear a dust mask
        when you mix POP, because the powder is fine and easy to breathe in.
      </p>
      <p>For contrast, here are Fubach&apos;s published terms, from our <Link href="/delivery">delivery page</Link>:</p>
      <ul>
        <li>Collection is free.</li>
        <li>Delivery is free within Ajah on orders of ₦1,000,000 or more.</li>
        <li>
          Other deliveries are priced on WhatsApp, based on where the order is going and how big it is. You pay the driver after delivery.
        </li>
        <li>No VAT added.</li>
      </ul>

      <h2>Returns and checking your order</h2>
      <p>
        When your POP arrives, check that the bags are sealed and dry. This is general good practice, not a Fubach policy. Damp or torn
        bags are worth raising straight away.
      </p>
      <p>
        Our returns page says paint, cement, POP and other mixed or opened products cannot be returned once opened. Returns must be
        reported within 24 hours of purchase. So decide on the product and quantity before you open a bag.
      </p>

      <h2>Working out how much you need before you shop around</h2>
      <p>
        Get the bag count first, so every seller quotes the same quantity. Our{' '}
        <Link href="/blog/how-many-bags-of-pop-cement">bag-count guide</Link> gives planning figures, and your installer should measure
        the job before you buy.
      </p>
      <p>
        Then check live prices in the <Link href="/blog/pop-cement-price-lagos">POP cement price guide</Link> instead of copying figures
        from forums or old posts. Prices change. For ceiling design or any structural decision, consult a qualified professional.
      </p>

      <h2>Buy POP cement in Ajah</h2>
      <p>
        Check stock and order online on our <Link href="/products">products page</Link>, or message us on WhatsApp at +234 800 000 0000.
        You can also visit us at 1 Sample Street, Ajah.
      </p>
    </>
  );
}
