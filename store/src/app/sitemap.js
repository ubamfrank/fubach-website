import { getDisplayCatalog } from '@/lib/catalog';
import { slugify } from '@/lib/utils';
import { POSTS } from '@/content/blog';

// Rendered per request: Zoho keys exist only at runtime, so a build-time render would freeze snapshot prices.
export const dynamic = 'force-dynamic';

const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://fubachventure.com';

export default async function sitemap() {
  const pages = ['', '/products', '/building-materials-ajah-lekki', '/blog', '/about', '/contact', '/faq', '/delivery', '/returns', '/privacy', '/terms'].map((path) => ({
    url: `${SITE}${path}`,
    changeFrequency: path === '/products' ? 'daily' : 'monthly',
    priority: path === '' ? 1 : 0.7,
  }));

  const products = (await getDisplayCatalog()).map((item) => ({
    url: `${SITE}/products/${item.id}--${slugify(item.name)}`,
    changeFrequency: 'daily',
    priority: 0.8,
  }));

  const posts = POSTS.map(({ meta }) => ({
    url: `${SITE}/blog/${meta.slug}`,
    changeFrequency: 'weekly',
    priority: 0.8,
  }));

  return [...pages, ...posts, ...products];
}
