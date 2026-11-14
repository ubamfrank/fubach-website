import { notFound } from 'next/navigation';
import { getDisplayCatalog } from '@/lib/catalog';
import { CATEGORY_NAMES, slugify } from '@/lib/utils';
import ProductDetailClient from './ProductDetailClient';
import { safeJsonLd } from '@/lib/jsonld';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://fubachventure.com';

export const revalidate = 3600;

// Server-rendered so Google and AI crawlers (which often skip JavaScript) see the product.
async function findProduct(slug) {
  const id = slug?.split('--')[0];
  const items = (await getDisplayCatalog()).map(({ _stockQty, ...item }) => item);
  const product = items.find((p) => p.id === id);
  return { product, items };
}

function absolute(url) {
  return url && url.startsWith('/') ? `${SITE_URL}${url}` : url;
}

function productUrl(p) {
  return `${SITE_URL}/products/${p.id}--${slugify(p.name)}`;
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const { product } = await findProduct(slug);
  if (!product) return { title: 'Product not found' };
  const category = CATEGORY_NAMES[product.category] || 'Building materials';
  const description = `${product.name} at Fubach Venture, Ajah, Lagos. ${category}, sold per ${product.unit || 'unit'}. Order online or on WhatsApp, delivery around Ajah and Lekki.`;
  return {
    title: `${product.name} in Ajah, Lagos`,
    description,
    alternates: { canonical: productUrl(product) },
    openGraph: {
      title: `${product.name} | Fubach Venture`,
      description,
      url: productUrl(product),
      ...(product.image ? { images: [{ url: absolute(product.image), alt: product.name }] } : {}),
    },
  };
}

export default async function ProductPage({ params }) {
  const { slug } = await params;
  const { product, items } = await findProduct(slug);
  if (!product) notFound();
  const related = items.filter((p) => p.id !== product.id && p.category === product.category).slice(0, 3);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description || product.name,
    ...(product.sku ? { sku: product.sku } : {}),
    ...(product.image ? { image: absolute(product.image) } : {}),
    category: CATEGORY_NAMES[product.category],
    offers: {
      '@type': 'Offer',
      url: productUrl(product),
      priceCurrency: 'NGN',
      price: product.price,
      availability: product.available ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      seller: { '@id': `${SITE_URL}/#localbusiness` },
      areaServed: 'Lagos, Nigeria',
    },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
      <ProductDetailClient initialProduct={product} initialRelated={related} />
    </>
  );
}
