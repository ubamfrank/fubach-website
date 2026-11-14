'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import ProductCard from '@/components/products/ProductCard';
import styles from './FeaturedProducts.module.css';

export default function FeaturedProducts() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    fetch('/api/zoho/items')
      .then((r) => r.json())
      .then((data) => {
        const arr = Array.isArray(data) ? data : [];
        // Show 8 available items: POP and gypsum first (our core range), then the rest
        const avail = arr.filter((p) => p.available);
        const core = avail.filter((p) => p.category === 'pop-screeding');
        const rest = avail.filter((p) => p.category !== 'pop-screeding');
        setProducts([...core, ...rest].slice(0, 8));
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  return (
    <section className="section">
      <div className="container">
        <div className={styles.header}>
          <div>
            <p className="section-label">Products</p>
            <h2 className={styles.title}>Featured Products</h2>
            <p className={styles.sub}>
              A few of the products we stock right now.
            </p>
          </div>
          <Link href="/products" className="btn btn-outline" id="featured-view-all-btn">
            View All Products <ArrowRight size={16} />
          </Link>
        </div>

        {loading ? (
          <div className={styles.grid}>
            {[...Array(8)].map((_, i) => (
              <div key={i} className={styles.skeletonCard}>
                <div className={`skeleton ${styles.skeletonImg}`} />
                <div className={styles.skeletonBody}>
                  <div className={`skeleton ${styles.skeletonLine}`} style={{ width: '60%' }} />
                  <div className={`skeleton ${styles.skeletonLine}`} style={{ width: '90%' }} />
                  <div className={`skeleton ${styles.skeletonLine}`} style={{ width: '40%' }} />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className={styles.grid}>
            {products.map((product, i) => (
              <ProductCard key={product.id} product={product} index={i} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
