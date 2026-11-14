import { NextResponse } from 'next/server';
import { getAccessToken } from '@/lib/zoho';
import { getDisplayCatalog } from '@/lib/catalog';
import { catalogHasImage } from '@/lib/catalog-image';

const ZOHO_API_BASE = 'https://www.zohoapis.com/books/v3';
const ORG_ID = process.env.ZOHO_ORG_ID || '';

/** GET /api/zoho/items/[id]/image — proxies the item picture from Zoho Books (token stays server-side) */
export async function GET(_request, { params }) {
  const { id } = await params;

  if (!/^\d+$/.test(id)) {
    return new NextResponse('Not found', { status: 404 });
  }
  if (!process.env.ZOHO_CLIENT_ID || !process.env.ZOHO_REFRESH_TOKEN) {
    return new NextResponse('Zoho not configured', { status: 503 });
  }

  try {
    // Only listed items with a picture reach Zoho. Any other id is answered here, so
    // anonymous callers cannot spend the store's Zoho API quota by guessing ids.
    // The catalog itself is cached (5 minutes), so this check costs no extra Zoho call.
    if (!catalogHasImage(await getDisplayCatalog(), id)) {
      return new NextResponse('Not found', {
        status: 404,
        headers: { 'Cache-Control': 'public, s-maxage=3600' },
      });
    }

    const token = await getAccessToken();
    const res = await fetch(
      `${ZOHO_API_BASE}/items/${id}/image?${new URLSearchParams({ organization_id: ORG_ID })}`,
      { headers: { Authorization: `Zoho-oauthtoken ${token}` }, next: { revalidate: 86400 } }
    );
    if (!res.ok) return new NextResponse('Not found', { status: 404 });

    return new NextResponse(await res.arrayBuffer(), {
      headers: {
        'Content-Type': res.headers.get('content-type') || 'image/jpeg',
        'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800',
      },
    });
  } catch (err) {
    console.error('[/api/zoho/items/image]', err.message);
    return new NextResponse('Image unavailable', { status: 502 });
  }
}
