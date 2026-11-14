import * as popCementMarket from './pop-cement-market-lagos';
import * as popCementPrices from './pop-cement-price-lagos';
import * as howManyBags from './how-many-bags-of-pop-cement';

/**
 * Blog posts. Each module exports `meta` (slug, title, description, published, updated, faqs)
 * and a default server component that receives the live catalog.
 * Newest first.
 */
export const POSTS = [popCementMarket, popCementPrices, howManyBags];

export function getPost(slug) {
  return POSTS.find((p) => p.meta.slug === slug);
}
