import Link from 'next/link';
import { notFound } from 'next/navigation';
import InfoPage from '@/components/layout/InfoPage';
import { POSTS, getPost } from '@/content/blog';
import { getDisplayCatalog } from '@/lib/catalog';
import { SITE } from '@/lib/site';
import { formatDate } from '@/lib/utils';
import { safeJsonLd } from '@/lib/jsonld';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://fubachventure.com';

// Rendered per request: Zoho keys exist only at runtime, so a build-time render would freeze snapshot prices.
export const dynamic = 'force-dynamic';


export async function generateMetadata({ params }) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) return { title: 'Article not found' };
  const { meta } = post;
  return {
    title: meta.title,
    description: meta.description,
    alternates: { canonical: `/blog/${meta.slug}` },
    openGraph: { type: 'article', title: meta.title, description: meta.description, publishedTime: meta.published },
  };
}

export default async function BlogPost({ params }) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();
  const { meta, default: Body } = post;
  const catalog = (await getDisplayCatalog()).map(({ _stockQty, ...item }) => item);
  const faqs = meta.faqs(catalog);
  const url = `${SITE_URL}/blog/${meta.slug}`;

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: meta.title,
      description: meta.description,
      datePublished: meta.published,
      dateModified: new Date().toISOString().slice(0, 10),
      mainEntityOfPage: url,
      author: { '@type': 'Organization', name: SITE.name, url: SITE_URL },
      publisher: { '@id': `${SITE_URL}/#localbusiness` },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqs.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
    },
  ];

  return (
    <InfoPage title={meta.title} updated={formatDate(new Date().toISOString())}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }} />
      <Body catalog={catalog} />
      <h2>Frequently asked questions</h2>
      {faqs.map(({ q, a }) => (
        <div key={q}>
          <h3>{q}</h3>
          <p>{a}</p>
        </div>
      ))}
      <p><Link href="/blog">← More guides</Link></p>
    </InfoPage>
  );
}
