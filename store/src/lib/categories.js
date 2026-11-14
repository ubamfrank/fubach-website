import { getDisplayCatalog } from '@/lib/catalog';
import { CATEGORY_NAMES } from '@/lib/utils';

/** Menu categories, only those that currently have at least one product. */
export async function getMenuCategories() {
  const items = await getDisplayCatalog();
  const present = new Set(items.map((item) => item.category));
  return Object.entries(CATEGORY_NAMES)
    .filter(([slug]) => present.has(slug))
    .map(([slug, label]) => ({ id: slug, label, href: `/products?category=${slug}` }));
}
