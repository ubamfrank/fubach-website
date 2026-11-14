import { getItems } from '@/lib/zoho';
import snapshot from '@/data/zoho-catalog.json';

/**
 * Catalog for DISPLAY (sitemap, listings). Live Zoho when configured, otherwise the snapshot.
 * Never use this to price an order: checkout prices from live Zoho only (see api/paystack/initialize).
 */
export async function getDisplayCatalog() {
  if (process.env.ZOHO_CLIENT_ID && process.env.ZOHO_REFRESH_TOKEN) {
    try {
      return await getItems();
    } catch (err) {
      console.error('[catalog] Zoho unavailable, using snapshot:', err.message);
    }
  }
  return snapshot.items;
}
