import Link from 'next/link';
import { SITE } from '@/lib/site';
import { formatAmount, slugify } from '@/lib/utils';

export const meta = {
  slug: 'pop-cement-price-lagos',
  title: 'POP Cement Price in Lagos Today (Ajah and Lekki)',
  description: 'Current prices for POP cement, filas, bonding agents and screeding paint at our Ajah shop, what makes POP prices go up or down, and how to buy for less.',
  published: '2026-10-18',
  faqs: (c) => {
    const pop = popItems(c);
    const cheapest = pop[0];
    return [
      {
        q: 'How much is a bag of POP cement in Lagos today?',
        a: cheapest
          ? `At Fubach Venture in Ajah, a 40kg bag of POP cement costs from ₦${formatAmount(cheapest.price)} (${cheapest.name}). Prices on our website update automatically when our stock prices change.`
          : 'See our products page for today\'s price.',
      },
      {
        q: 'Why do POP cement prices differ between shops?',
        a: 'Brand, bag weight, how much you buy, and delivery all change the price. Always compare the price per 40kg bag, and ask whether delivery is included.',
      },
      {
        q: 'Is VAT added to your prices?',
        a: 'No. The price you see is the price you pay for the product.',
      },
    ];
  },
};

function popItems(catalog) {
  return catalog.filter((p) => /pop cement|gips/i.test(p.name) && p.price > 0).sort((a, b) => a.price - b.price);
}

function link(p) {
  return `/products/${p.id}--${slugify(p.name)}`;
}

export default function Post({ catalog }) {
  const pop = popItems(catalog);
  const related = catalog.filter((p) => /filas|fibre|bond|paint|titan/i.test(p.name) && p.price > 0);

  return (
    <>
      <p>
        <strong>Short answer:</strong>{' '}
        {pop[0]
          ? <>a 40kg bag of POP cement costs from <strong>₦{formatAmount(pop[0].price)}</strong> at our shop in Ajah today. </>
          : null}
        The table below shows every POP product we stock, with today&apos;s price. It updates automatically when our prices change.
      </p>

      <h2>POP cement prices today</h2>
      <table>
        <thead><tr><th>Product</th><th>Price</th><th>Stock</th></tr></thead>
        <tbody>
          {pop.map((p) => (
            <tr key={p.id}>
              <td><Link href={link(p)}>{p.name}</Link></td>
              <td>₦{formatAmount(p.price)} per {p.unit || 'bag'}</td>
              <td>{p.available ? 'In stock' : 'Out of stock'}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Other materials for POP and screeding</h2>
      <table>
        <thead><tr><th>Product</th><th>Price</th></tr></thead>
        <tbody>
          {related.map((p) => (
            <tr key={p.id}>
              <td><Link href={link(p)}>{p.name}</Link></td>
              <td>₦{formatAmount(p.price)} per {p.unit || 'unit'}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>What makes POP cement prices go up or down</h2>
      <ul>
        <li><strong>Brand.</strong> Different gypsum brands are priced differently. We stock more than one so you can choose.</li>
        <li><strong>Bag weight.</strong> Compare prices per 40kg bag. A cheaper bag is not cheaper if it holds less.</li>
        <li><strong>Quantity.</strong> Contractors buying for a whole building can ask us on WhatsApp about larger orders.</li>
        <li><strong>Delivery.</strong> Some prices you see online do not include delivery. Ours are product prices; delivery is free in some cases and otherwise agreed with you before we send.</li>
        <li><strong>Season and supply.</strong> Prices across Lagos move with supply from the factories and transport costs.</li>
      </ul>

      <h2>How to buy POP cement for less</h2>
      <ol>
        <li>Work out how many bags you need first. Our guide <Link href="/blog/how-many-bags-of-pop-cement">How many bags of POP cement do I need?</Link> helps.</li>
        <li>Buy filas and bonding agent in the same order, so you only pay for one delivery.</li>
        <li>Collect from our shop if you have transport. Pick-up is free.</li>
      </ol>

      <h2>Where to buy in Ajah and Lekki</h2>
      <p>
        {SITE.name}, {SITE.address}. Open Monday to Saturday. Order <Link href="/products">online</Link>, call or WhatsApp{' '}
        <a href={SITE.whatsapp}>{SITE.whatsappDisplay}</a>, or visit the shop (
        <a href="https://maps.google.com/?cid=5724523190363913446">directions</a>).
      </p>
    </>
  );
}
