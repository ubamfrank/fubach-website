'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ShoppingCart,
  MessageCircle,
  Package,
  Paintbrush,
  Minus,
  Plus,
  Share2,
  CheckCircle,
} from 'lucide-react';
import { useCart } from '@/components/cart/CartProvider';
import { useToast } from '@/components/ui/ToastProvider';
import { formatAmount, CATEGORY_NAMES } from '@/lib/utils';
import styles from './ProductDetail.module.css';

export default function ProductDetailClient({ initialProduct = null, initialRelated = [] }) {
  const params   = useParams();
  const router   = useRouter();
  const { addItem } = useCart();
  const { success } = useToast();

  const [product,  setProduct]  = useState(initialProduct);
  const [related,  setRelated]  = useState(initialRelated);
  const [loading,  setLoading]  = useState(!initialProduct);
  const [qty,      setQty]      = useState(1);
  const [added,    setAdded]    = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  // Extract ID from slug like "mock-1--premium-emulsion-paint"
  const slug = params.slug;
  const id   = slug?.split('--')[0];

  useEffect(() => {
    if (!id || initialProduct) return;
    Promise.all([
      fetch('/api/zoho/items').then((r) => r.json()),
    ]).then(([items]) => {
      const arr  = Array.isArray(items) ? items : [];
      const prod = arr.find((p) => p.id === id);
      if (!prod) { router.push('/products'); return; }
      setProduct(prod);
      setRelated(arr.filter((p) => p.id !== id && p.category === prod.category).slice(0, 3));
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [id]);

  function handleAddToCart() {
    if (!product) return;
    addItem({ ...product, quantity: qty });
    success('Added to cart', `${qty}× ${product.name}`);
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  }

  if (loading) {
    return (
      <div className={styles.wrapper}>
        <div className="container">
          <div className={styles.loadingLayout}>
            <div className={`skeleton ${styles.skeletonImg}`} />
            <div className={styles.skeletonInfo}>
              <div className="skeleton" style={{ height: 16, width: '40%', borderRadius: 4 }} />
              <div className="skeleton" style={{ height: 36, width: '80%', borderRadius: 4, marginTop: 12 }} />
              <div className="skeleton" style={{ height: 14, width: '100%', borderRadius: 4, marginTop: 16 }} />
              <div className="skeleton" style={{ height: 14, width: '90%', borderRadius: 4, marginTop: 8 }} />
              <div className="skeleton" style={{ height: 48, width: '60%', borderRadius: 8, marginTop: 24 }} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!product) return null;

  const whatsappMsg = encodeURIComponent(
    `Hi! I'm interested in *${product.name}* (₦${formatAmount(product.price)}). Is it available?`
  );

  return (
    <div className={styles.wrapper}>
      <div className="container">
        {/* Breadcrumb */}
        <nav className={styles.breadcrumb} aria-label="Breadcrumb">
          <Link href="/products" className={styles.breadcrumbLink}>Products</Link>
          <span className={styles.breadcrumbSep}>/</span>
          <Link href={`/products?category=${product.category}`} className={styles.breadcrumbLink}>
            {CATEGORY_NAMES[product.category] || 'Products'}
          </Link>
          <span className={styles.breadcrumbSep}>/</span>
          <span className={styles.breadcrumbCurrent}>{product.name}</span>
        </nav>

        {/* Product layout */}
        <div className={styles.layout}>
          {/* Image */}
          <div className={`card ${styles.imageCard}`}>
            <div className={styles.imageWrap}>
              <div className={styles.imagePlaceholder} style={{ position: 'relative' }}>
                {product.category === 'paints' ? (
                  <Paintbrush size={80} strokeWidth={0.8} style={{ color: 'var(--gold-500)', opacity: 0.3 }} />
                ) : (
                  <Package size={80} strokeWidth={0.8} style={{ color: 'var(--gold-500)', opacity: 0.3 }} />
                )}
                {product.image && !imgFailed && (
            <img
              src={product.image}
              alt={product.name}
              loading="lazy"
              onError={() => setImgFailed(true)}
              style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
            />
          )}
              </div>
            </div>

            {/* Badges */}
            <div className={styles.imageBadges}>
              {product.available ? (
                <span className="badge badge-success">
                  <CheckCircle size={10} fill="currentColor" /> In Stock
                </span>
              ) : (
                <span className="badge badge-muted">Contact for Availability</span>
              )}
              <span className="badge badge-gold">{CATEGORY_NAMES[product.category]}</span>
            </div>
          </div>

          {/* Info */}
          <div className={styles.info}>
            <div>
              {product.sku && <p className={styles.sku}>SKU: {product.sku}</p>}
              <h1 className={styles.productName}>{product.name}</h1>
              {product.unit && <p className={styles.unit}>Sold per: <strong>{product.unit}</strong></p>}
            </div>

            {/* Price */}
            <div className={styles.priceRow}>
              <span className={styles.price}>₦{formatAmount(product.price)}</span>
              <span className={styles.priceUnit}>/ {product.unit || 'unit'}</span>
            </div>

            {/* Description */}
            {product.description && (
              <p className={styles.description}>{product.description}</p>
            )}

            {/* Divider */}
            <hr className="divider" />

            {product.available ? (
              <>
                {/* Quantity selector */}
                <div className={styles.qtyRow}>
                  <label className="label" style={{ marginBottom: 0 }}>Quantity</label>
                  <div className={styles.qtyControl}>
                    <button
                      className={styles.qtyBtn}
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      id="detail-qty-dec"
                    >
                      <Minus size={14} />
                    </button>
                    <span className={styles.qtyVal}>{qty}</span>
                    <button
                      className={styles.qtyBtn}
                      onClick={() => setQty((q) => q + 1)}
                      aria-label="Increase quantity"
                      id="detail-qty-inc"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>

                {/* Subtotal */}
                <p className={styles.subtotal}>
                  Subtotal: <strong>₦{formatAmount(product.price * qty)}</strong>
                </p>

                {/* Add to cart */}
                <button
                  className={`btn btn-primary btn-lg ${styles.addBtn} ${added ? styles.addedBtn : ''}`}
                  onClick={handleAddToCart}
                  id="detail-add-to-cart"
                >
                  {added ? (
                    <><CheckCircle size={18} /> Added to Cart!</>
                  ) : (
                    <><ShoppingCart size={18} /> Add to Cart</>
                  )}
                </button>
              </>
            ) : (
              <div className={styles.unavailWrap}>
                <p className={styles.unavailNote}>
                  This item is currently out of stock. Contact us to check availability or request a restock.
                </p>
                <a
                  href={`https://wa.me/2348000000000?text=${whatsappMsg}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline btn-lg"
                  style={{ justifyContent: 'center' }}
                  id="detail-request-quote"
                >
                  <MessageCircle size={18} /> Request Quote on WhatsApp
                </a>
              </div>
            )}

            {/* Ask about product */}
            <a
              href={`https://wa.me/2348000000000?text=${whatsappMsg}`}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.askLink}
              id="detail-ask-whatsapp"
            >
              💬 Ask about this product on WhatsApp
            </a>

            {/* Back link */}
            <Link href="/products" className={styles.backLink}>
              <ArrowLeft size={14} /> Back to all products
            </Link>
          </div>
        </div>

        {/* Related products */}
        {related.length > 0 && (
          <div className={styles.related}>
            <h2 className={styles.relatedTitle}>You May Also Like</h2>
            <div className={styles.relatedGrid}>
              {related.map((p) => (
                <Link key={p.id} href={`/products/${p.id}--${p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} className={`card ${styles.relatedCard}`}>
                  <div className={styles.relatedImg}>
                    <Package size={32} strokeWidth={1} style={{ color: 'var(--gold-500)', opacity: 0.35 }} />
                  </div>
                  <div className={styles.relatedInfo}>
                    <p className={styles.relatedName}>{p.name}</p>
                    <p className={styles.relatedPrice}>₦{formatAmount(p.price)}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
