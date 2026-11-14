/**
 * ZOHO BOOKS API CLIENT — Fubach Venture
 * Fetches inventory items and creates sales orders.
 * All stock checks are server-side only — never exposed to frontend.
 */

const ZOHO_AUTH_URL  = 'https://accounts.zoho.com/oauth/v2/token';
const ZOHO_API_BASE  = 'https://www.zohoapis.com/books/v3';
const ORG_ID         = process.env.ZOHO_ORG_ID || '';

// One token cache for the whole server process. Kept on globalThis so dev hot-reloads and the
// different API routes share it. Zoho rate-limits token refreshes, so:
//  - a valid token is reused for 55 minutes
//  - concurrent callers share ONE in-flight refresh (a page with 12 pictures = 1 refresh, not 12)
//  - after a failed refresh we wait 2 minutes before asking Zoho again
const cache = (globalThis.__fubachZohoToken ??= { token: null, expiresAt: 0, inflight: null, retryAt: 0, lastError: '' });

async function refreshAccessToken() {
  const res = await fetch(ZOHO_AUTH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    // Secrets in the body, never in the URL (URLs end up in logs)
    body: new URLSearchParams({
      refresh_token: process.env.ZOHO_REFRESH_TOKEN || '',
      client_id:     process.env.ZOHO_CLIENT_ID     || '',
      client_secret: process.env.ZOHO_CLIENT_SECRET || '',
      grant_type:    'refresh_token',
    }),
  });
  const data = await res.json().catch(() => ({}));

  if (!data.access_token) {
    cache.retryAt   = Date.now() + 2 * 60 * 1000;
    cache.lastError = data.error_description || data.error || `HTTP ${res.status}`;
    throw new Error(`Zoho auth failed: ${cache.lastError}`);
  }

  cache.token     = data.access_token;
  cache.expiresAt = Date.now() + 55 * 60 * 1000;
  cache.retryAt   = 0;
  return cache.token;
}

/** Access token for Zoho Books, shared and rate-limit friendly. */
export async function getAccessToken() {
  if (cache.token && Date.now() < cache.expiresAt) return cache.token;
  if (Date.now() < cache.retryAt) {
    throw new Error(`Zoho auth paused after an error (${cache.lastError}); retrying after ${new Date(cache.retryAt).toISOString()}`);
  }
  if (!cache.inflight) {
    cache.inflight = refreshAccessToken().finally(() => { cache.inflight = null; });
  }
  return cache.inflight;
}

/** Fetch all items from Zoho Books */
export async function getItems() {
  const token = await getAccessToken();

  const params = new URLSearchParams({
    organization_id: ORG_ID,
    status: 'active',
  });

  const res  = await fetch(`${ZOHO_API_BASE}/items?${params}`, {
    headers: { Authorization: `Zoho-oauthtoken ${token}` },
    next: { revalidate: 300 }, // ISR: cache 5 minutes
  });

  const data = await res.json();
  if (data.code !== 0) throw new Error(`Zoho items error: ${data.message}`);

  // Transform: add availability (boolean only, never count)
  return (data.items || []).map(normalizeItem);
}

/** Fetch a single item by ID */
export async function getItemById(itemId) {
  const token = await getAccessToken();

  const params = new URLSearchParams({ organization_id: ORG_ID });
  const res  = await fetch(`${ZOHO_API_BASE}/items/${itemId}?${params}`, {
    headers: { Authorization: `Zoho-oauthtoken ${token}` },
    next: { revalidate: 300 },
  });

  const data = await res.json();
  if (data.code !== 0) throw new Error(`Zoho item error: ${data.message}`);

  return normalizeItem(data.item);
}

/**
 * Check stock (internal only — NEVER send this to the frontend)
 * Returns: true if in stock, false if not
 */
export async function checkStock(itemId) {
  try {
    const item = await getItemById(itemId);
    return (item._stockQty || 0) > 0;
  } catch {
    return true; // fail-open: assume available
  }
}

// ── Private ──────────────────────────────────────────────────────────────────

/**
 * Normalize a Zoho item to our frontend shape.
 * IMPORTANT: `_stockQty` is prefixed with _ to signal "do not send to client".
 * The API route strips it before returning to the browser.
 */
function normalizeItem(item) {
  const stockQty = item.stock_on_hand ?? item.available_stock ?? 0;

  return {
    id:          item.item_id,
    item_id:     item.item_id,
    name:        item.name,
    description: item.description || '',
    price:       item.rate || 0,
    sku:         item.sku || '',
    unit:        item.unit || 'piece',
    category:    mapCategory(item.item_type, item.name, item.description),
    image:       item.image_name ? `/api/zoho/items/${item.item_id}/image` : null,
    available:   stockQty > 0,    // boolean — safe to send to frontend
    _stockQty:   stockQty,        // PRIVATE — strip before sending to client
  };
}

/** Map Zoho item type/name to our site categories */
function mapCategory(_type, name, description) {
  const text = `${name} ${description}`.toLowerCase();

  // Check paint BEFORE pop — "POP Paint" is a paint product, not POP cement
  if (text.includes('paint') || text.includes('emulsion') || text.includes('gloss') || text.includes('texcote')) return 'paints';
  // POP cement / plaster / screeding products
  if (text.includes('pop') || text.includes('gips') || text.includes('plaster') || text.includes('screed') || text.includes('floor')) return 'pop-screeding';
  // Tools
  if (text.includes('tool') || text.includes('brush') || text.includes('roller') || text.includes('trowel')) return 'tools';

  // Default: bond, fiber filas, admixtures, and other building accessories
  return 'accessories';
}
