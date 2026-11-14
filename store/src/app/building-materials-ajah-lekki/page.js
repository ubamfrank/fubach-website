import Link from 'next/link';
import InfoPage from '@/components/layout/InfoPage';
import { SITE } from '@/lib/site';
import { getDisplayCatalog } from '@/lib/catalog';
import { FREE_DELIVERY_FROM, FREE_DELIVERY_AREA } from '@/lib/order';
import { CATEGORY_NAMES, slugify, formatAmount } from '@/lib/utils';
import { safeJsonLd } from '@/lib/jsonld';

// Rendered per request: Zoho keys exist only at runtime, so a build-time render would freeze snapshot prices.
export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'POP Cement & Building Materials in Ajah and Lekki, Lagos (Prices)',
  description: 'Where to buy POP cement, screeding materials, filas, Metro Bond, Top Bond and paint in Ajah and Lekki. Current prices, shop address at 1 Sample Street, Ajah, and delivery details.',
  alternates: { canonical: '/building-materials-ajah-lekki' },
};

const AREAS = 'Ajah, Lekki, Sangotedo, Abraham Adesanya, Badore, Ado, Lakowe, Awoyaya and Victoria Garden City';

function faqs(cheapestPop) {
  return [
    {
      q: 'Where can I buy POP cement in Ajah?',
      a: `At ${SITE.name}, ${SITE.address}. You can buy in the shop, order online at fubachventure.com, or order on WhatsApp at ${SITE.whatsappDisplay}.`,
    },
    {
      q: 'What is the price of POP cement in Ajah today?',
      a: cheapestPop
        ? `At ${SITE.name}, POP cement starts from ₦${formatAmount(cheapestPop.price)} per ${cheapestPop.unit || 'bag'} (${cheapestPop.name}). The full, current price list is on this page and on our products page.`
        : `See our products page for today's prices, or ask on WhatsApp at ${SITE.whatsappDisplay}.`,
    },
    {
      q: 'Do you deliver to Lekki and Sangotedo?',
      a: `Yes. We deliver around ${AREAS}. Delivery is free within ${FREE_DELIVERY_AREA} on orders of ₦${formatAmount(FREE_DELIVERY_FROM)} or more; other delivery prices are agreed on WhatsApp. Pick-up from the shop is free.`,
    },
    {
      q: 'What do I need for POP ceiling and wall screeding?',
      a: 'For a POP ceiling: POP cement (gypsum) and fibre filler (filas). For wall screeding: POP cement or screeding paint, a bonding agent such as Metro Bond or Top Bond, and fibre filler for strength. Ask us on WhatsApp and we will help you work out quantities.',
    },
    {
      q: 'What are your opening hours?',
      a: 'Monday, Tuesday, Wednesday and Friday 08:00–18:00; Thursday 10:00–18:00; Saturday 09:00–18:00; closed on Sunday.',
    },
  ];
}

export default async function AjahLekkiPage() {
  const items = (await getDisplayCatalog()).filter((p) => p.price > 0);
  const byCategory = items.reduce((acc, p) => {
    (acc[p.category] ||= []).push(p);
    return acc;
  }, {});
  const cheapestPop = items
    .filter((p) => /pop cement|gips/i.test(p.name))
    .sort((a, b) => a.price - b.price)[0];
  const list = faqs(cheapestPop);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: list.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };

  return (
    <InfoPage
      title="POP Cement & Building Materials in Ajah and Lekki"
      intro={`${SITE.name} is a building materials shop at ${SITE.address}. We sell POP cement, screeding materials, filas, bonding agents, waterproof admixture and paint to builders and homeowners across ${AREAS}.`}
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />

      <h2>Current prices</h2>
      <p>Prices below are what you pay for the product. No VAT is added.</p>
      {Object.entries(byCategory).map(([cat, products]) => (
        <section key={cat}>
          <h3>{CATEGORY_NAMES[cat] || 'Other materials'}</h3>
          <ul>
            {products.map((p) => (
              <li key={p.id}>
                <Link href={`/products/${p.id}--${slugify(p.name)}`}>{p.name}</Link>: ₦{formatAmount(p.price)} per {p.unit || 'unit'}
                {p.available ? '' : ' (out of stock)'}
              </li>
            ))}
          </ul>
        </section>
      ))}

      <h2>How to buy</h2>
      <ul>
        <li><strong>In the shop:</strong> {SITE.address} (<a href="https://maps.google.com/?cid=5724523190363913446">directions on Google Maps</a>).</li>
        <li><strong>Online:</strong> <Link href="/products">choose your products</Link> and pay by card or bank transfer.</li>
        <li><strong>WhatsApp or phone:</strong> <a href={SITE.whatsapp}>{SITE.whatsappDisplay}</a>.</li>
      </ul>

      <h2>Questions</h2>
      {list.map(({ q, a }) => (
        <div key={q}>
          <h3>{q}</h3>
          <p>{a}</p>
        </div>
      ))}
    </InfoPage>
  );
}
