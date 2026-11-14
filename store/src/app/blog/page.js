import Link from 'next/link';
import InfoPage from '@/components/layout/InfoPage';
import { POSTS } from '@/content/blog';
import { formatDate } from '@/lib/utils';

export const metadata = {
  title: 'Building Guides & POP Tips',
  description: 'Practical guides on POP cement, screeding, bonding agents and paint from Fubach Venture, a building materials shop in Ajah, Lagos.',
  alternates: { canonical: '/blog' },
};

export default function BlogIndex() {
  return (
    <InfoPage title="Building Guides & POP Tips" intro="Straight answers to the questions our customers ask in the shop every day.">
      {POSTS.map(({ meta }) => (
        <article key={meta.slug}>
          <h2><Link href={`/blog/${meta.slug}`}>{meta.title}</Link></h2>
          <p>{meta.description}</p>
          <p><small>Published {formatDate(meta.published)}</small></p>
        </article>
      ))}
    </InfoPage>
  );
}
