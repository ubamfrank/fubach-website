import { getDisplayCatalog } from '@/lib/catalog';
import { SITE } from '@/lib/site';
import { POSTS } from '@/content/blog';
import { CATEGORY_NAMES, slugify, formatAmount } from '@/lib/utils';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://fubachventure.com';

// Rendered per request: Zoho keys exist only at runtime, so a build-time render would freeze snapshot prices.
export const dynamic = 'force-dynamic';

/** /llms.txt — plain-text summary for AI assistants (llmstxt.org format). */
export async function GET() {
  const items = await getDisplayCatalog();
  const products = items
    .map((p) => `- [${p.name}](${SITE_URL}/products/${p.id}--${slugify(p.name)}): ${CATEGORY_NAMES[p.category] || 'Building materials'}, ₦${formatAmount(p.price)} per ${p.unit || 'unit'}${p.available ? '' : ' (out of stock)'}`)
    .join('\n');

  const guides = POSTS.map(({ meta }) => `- [${meta.title}](${SITE_URL}/blog/${meta.slug}): ${meta.description}`).join(String.fromCharCode(10));

  const body = `# ${SITE.name}

> ${SITE.name} is a building materials store in Ajah, Lagos, Nigeria, operated by ${SITE.legalName} (${SITE.rcNumber}). It sells POP cement (gypsum plaster), screeding materials, fibre filler (filas), bonding agents (Metro Bond, Top Bond), waterproof cement admixture (Titan 40) and paints (Glova, Metro, Best P.O.P paint) to contractors, builders and homeowners in Ajah, Lekki, Sangotedo, Abraham Adesanya, Badore, Lakowe, Awoyaya and the rest of Lagos.

## Key facts
- Address: ${SITE.address}. Google Maps: https://maps.google.com/?cid=5724523190363913446
- Phone and WhatsApp: ${SITE.whatsappDisplay}
- Email: ${SITE.email}
- Hours: Monday, Tuesday, Wednesday and Friday 08:00–18:00; Thursday 10:00–18:00; Saturday 09:00–18:00; Sunday closed (Lagos time)
- Buy in the shop, order online at ${SITE_URL} (pay by card or bank transfer through Paystack), or order on WhatsApp
- Delivery around Ajah and Lekki; pick-up from the shop is free
- Prices on the website are the prices you pay for products; no VAT is added

## Products and current prices
${products}

## Guides
${guides}

## Pages
- [All products](${SITE_URL}/products)
- [POP cement and building materials in Ajah and Lekki](${SITE_URL}/building-materials-ajah-lekki)
- [How to order and FAQ](${SITE_URL}/faq)
- [Delivery](${SITE_URL}/delivery)
- [About](${SITE_URL}/about)
- [Contact](${SITE_URL}/contact)
`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
