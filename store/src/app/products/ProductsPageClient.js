'use client';

import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import ProductCard from '@/components/products/ProductCard';
import { CATEGORY_NAMES, debounce } from '@/lib/utils';
import styles from './ProductsPage.module.css';


const SORT_OPTIONS = [
  { value: 'default',   label: 'Default' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc',label: 'Price: High to Low' },
  { value: 'name-asc',  label: 'Name: A–Z' },
];

export default function ProductsPageClient({ categories = [] }) {
  const CATEGORIES = [{ id: 'all', label: 'All Products' }, ...categories];
  const searchParams  = useSearchParams();
  const initCategory  = searchParams.get('category') || 'all';

  const [products,  setProducts]  = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [category,  setCategory]  = useState(initCategory);
  const [sort,      setSort]      = useState('default');
  const [search,    setSearch]    = useState(searchParams.get('q') || '');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const fetchProducts = useCallback(async (cat, q) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (cat && cat !== 'all') params.set('category', cat);
      if (q) params.set('q', q);

      const res  = await fetch(`/api/zoho/items?${params}`);
      const data = await res.json();
      setProducts(Array.isArray(data) ? data : []);
    } catch {
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Debounced search
  const debouncedFetch = useCallback(debounce(fetchProducts, 300), [fetchProducts]);

  useEffect(() => {
    fetchProducts(category, search);
  }, [category]);

  useEffect(() => {
    if (search !== '') debouncedFetch(category, search);
    else fetchProducts(category, '');
  }, [search]);

  const sorted = [...products].sort((a, b) => {
    switch (sort) {
      case 'price-asc':  return a.price - b.price;
      case 'price-desc': return b.price - a.price;
      case 'name-asc':   return a.name.localeCompare(b.name);
      default: return 0;
    }
  });

  return (
    <div className={styles.wrapper}>
      {/* Page header */}
      <div className={styles.pageHeader}>
        <div className="container">
          <h1 className={styles.pageTitle}>
            {category === 'all' ? 'All Products' : CATEGORY_NAMES[category] || 'Products'}
          </h1>
          <p className={styles.pageDesc}>
            {sorted.length > 0
              ? `${sorted.length} products available`
              : loading ? 'Loading products…' : 'No products found'}
          </p>
        </div>
      </div>

      <div className="container">
        <div className={styles.layout}>
          {/* Sidebar filters */}
          <aside className={`${styles.sidebar} ${mobileFiltersOpen ? styles.sidebarOpen : ''}`}>
            <div className={styles.sidebarHeader}>
              <h3 className={styles.sidebarTitle}>Filters</h3>
              <button
                className={styles.sidebarClose}
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
              >
                <X size={18} />
              </button>
            </div>

            {/* Categories */}
            <div className={styles.filterGroup}>
              <p className={styles.filterLabel}>Category</p>
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  className={`${styles.filterBtn} ${category === cat.id ? styles.filterActive : ''}`}
                  onClick={() => { setCategory(cat.id); setMobileFiltersOpen(false); }}
                  id={`filter-cat-${cat.id}`}
                >
                  {cat.label}
                  {category === cat.id && <span className={styles.filterCheck}>✓</span>}
                </button>
              ))}
            </div>

            {/* Availability */}
            <div className={styles.filterGroup}>
              <p className={styles.filterLabel}>Sort By</p>
              {SORT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  className={`${styles.filterBtn} ${sort === opt.value ? styles.filterActive : ''}`}
                  onClick={() => setSort(opt.value)}
                  id={`sort-${opt.value}`}
                >
                  {opt.label}
                  {sort === opt.value && <span className={styles.filterCheck}>✓</span>}
                </button>
              ))}
            </div>
          </aside>

          {/* Main content */}
          <main className={styles.main}>
            {/* Toolbar */}
            <div className={styles.toolbar}>
              {/* Search */}
              <div className={styles.searchWrap}>
                <Search size={16} className={styles.searchIcon} />
                <input
                  type="search"
                  className={`input ${styles.searchInput}`}
                  placeholder="Search products…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Search products"
                  id="products-search"
                />
                {search && (
                  <button
                    className={styles.clearSearch}
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Mobile filter toggle */}
              <button
                className={`btn btn-outline btn-sm ${styles.mobileFilterBtn}`}
                onClick={() => setMobileFiltersOpen(true)}
                id="mobile-filter-btn"
              >
                <SlidersHorizontal size={14} />
                Filters
              </button>
            </div>

            {/* Active category label */}
            {category !== 'all' && (
              <div className={styles.activeFilter}>
                <span>Category:</span>
                <span className="badge badge-gold">{CATEGORY_NAMES[category]}</span>
                <button
                  className={styles.clearFilter}
                  onClick={() => setCategory('all')}
                  aria-label="Remove category filter"
                >
                  <X size={12} />
                </button>
              </div>
            )}

            {/* Product grid */}
            {loading ? (
              <div className={styles.grid}>
                {[...Array(8)].map((_, i) => (
                  <div key={i} className={styles.skeletonCard}>
                    <div className={`skeleton ${styles.skeletonImg}`} />
                    <div style={{ padding: '16px' }}>
                      <div className="skeleton" style={{ height: 14, width: '60%', marginBottom: 8, borderRadius: 4 }} />
                      <div className="skeleton" style={{ height: 12, width: '90%', marginBottom: 8, borderRadius: 4 }} />
                      <div className="skeleton" style={{ height: 18, width: '40%', borderRadius: 4 }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : sorted.length === 0 ? (
              <div className={styles.empty}>
                <p className={styles.emptyTitle}>No products found</p>
                <p className={styles.emptyDesc}>
                  Try a different category or search term, or{' '}
                  <a href="https://wa.me/2348000000000" target="_blank" rel="noopener noreferrer">
                    contact us on WhatsApp
                  </a>{' '}
                  for custom orders.
                </p>
                <button className="btn btn-outline" onClick={() => { setCategory('all'); setSearch(''); }}>
                  Clear Filters
                </button>
              </div>
            ) : (
              <div className={styles.grid}>
                {sorted.map((product, i) => (
                  <ProductCard key={product.id} product={product} index={i} />
                ))}
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Mobile sidebar overlay */}
      {mobileFiltersOpen && (
        <div className={styles.overlay} onClick={() => setMobileFiltersOpen(false)} />
      )}
    </div>
  );
}
