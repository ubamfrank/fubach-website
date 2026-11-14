import { NextResponse } from 'next/server';
import { getItems } from '@/lib/zoho';
import catalog from '@/data/zoho-catalog.json';

/** GET /api/zoho/items — Returns sanitized product list (no stock counts) */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');
    const search   = searchParams.get('q');

    // Check if Zoho credentials are configured
    if (!process.env.ZOHO_CLIENT_ID || !process.env.ZOHO_REFRESH_TOKEN) {
      // Return mock data for development without credentials
      return NextResponse.json(getMockProducts(category, search), {
        headers: { 'Cache-Control': 's-maxage=300, stale-while-revalidate=600' },
      });
    }

    const allItems = await getItems();

    // Sanitize: remove internal _stockQty before sending to client
    let items = allItems.map(({ _stockQty, ...safeItem }) => safeItem);

    // Filter by category
    if (category && category !== 'all') {
      items = items.filter((item) => item.category === category);
    }

    // Filter by search query
    if (search) {
      const q = search.toLowerCase();
      items = items.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q)
      );
    }

    return NextResponse.json(items, {
      headers: { 'Cache-Control': 's-maxage=300, stale-while-revalidate=600' },
    });
  } catch (err) {
    console.error('[/api/zoho/items]', err.message);
    // Fall back to mock data on error
    return NextResponse.json(getMockProducts(), { status: 200 });
  }
}

/** Zoho catalog snapshot, used when live Zoho credentials are not configured */
function getMockProducts(category, search) {
  let filtered = [...catalog.items];
  if (category && category !== 'all') {
    filtered = filtered.filter((p) => p.category === category);
  }
  if (search) {
    const q = search.toLowerCase();
    filtered = filtered.filter(
      (p) => p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
    );
  }
  return filtered;
}
