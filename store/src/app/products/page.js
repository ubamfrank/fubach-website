import { Suspense } from 'react';
import ProductsPageClient from './ProductsPageClient';
import { getMenuCategories } from '@/lib/categories';

export const metadata = {
  title: 'Products and Prices',
  description: 'Paints, POP and gypsum cement, bonds and admixtures with current prices. Pay online with Paystack or order on WhatsApp.',
  alternates: { canonical: '/products' },
};

export default async function ProductsPage() {
  const categories = await getMenuCategories();
  return (
    <Suspense
      fallback={
        <div style={{ minHeight: '100vh' }}>
          <div className="container" style={{ paddingTop: '2rem' }}>
            <h1>All Products</h1>
          </div>
        </div>
      }
    >
      <ProductsPageClient categories={categories} />
    </Suspense>
  );
}
