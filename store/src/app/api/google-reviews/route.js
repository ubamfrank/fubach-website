import { NextResponse } from 'next/server';

const GOOGLE_API_KEY = process.env.GOOGLE_MAPS_API_KEY || '';
const CID = '5724510006249585894'; // Fubach Venture CID (from maps hex 4f71978306207ce6)

export async function GET() {
  try {
    if (!GOOGLE_API_KEY) {
      // No API key yet: return no reviews. The site hides the section rather than invent one.
      return NextResponse.json({ rating: 0, user_ratings_total: 0, reviews: [] });
    }

    const res = await fetch(
      `https://maps.googleapis.com/maps/api/place/details/json?cid=${CID}&fields=rating,reviews,user_ratings_total&key=${GOOGLE_API_KEY}`,
      { next: { revalidate: 3600 } } // Cache for 1 hour
    );
    const data = await res.json();

    if (data.status !== 'OK') {
      throw new Error(`Google Places API error: ${data.status}`);
    }

    const details = data.result || {};
    const reviews = (details.reviews || []).map((r) => ({
      author_name: r.author_name,
      profile_photo_url: r.profile_photo_url || null,
      rating: r.rating,
      relative_time_description: r.relative_time_description,
      text: r.text,
    }));

    return NextResponse.json({
      rating: details.rating || 0,
      user_ratings_total: details.user_ratings_total || 0,
      reviews,
    });
  } catch (err) {
    console.error('[/api/google-reviews]', err.message);

    // Never show an invented review when Google is unreachable
    return NextResponse.json({ rating: 0, user_ratings_total: 0, reviews: [] });
  }
}
