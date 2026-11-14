'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ShoppingCart, MessageCircle, Package, Paintbrush } from 'lucide-react';
import { useCart } from '@/components/cart/CartProvider';
import { useToast } from '@/components/ui/ToastProvider';
import { formatAmount, slugify, CATEGORY_NAMES } from '@/lib/utils';
import styles from './ProductCard.module.css';

const CATEGORY_ICONS = {
  'paints':        Paintbrush,
  'pop-screeding': Package,
  'accessories':   Package,
  'tools':         Package,
};

export default function ProductCard({ product, index = 0 }) {
  const { addItem } = useCart();
  const { success } = useToast();
  const [imgFailed, setImgFailed] = useState(false);

  const slug       = slugify(product.name);
  const CatIcon    = CATEGORY_ICONS[product.category] || Package;
  const catLabel   = CATEGORY_NAMES[product.category] || 'Product';
  const whatsappMsg = encodeURIComponent(
    `Hi! I'm interested in *${product.name}* (₦${formatAmount(product.price)}). Is it available?`
  );

  function handleAddToCart(e) {
    e.preventDefault();
    addItem({
      id:       product.id,
      item_id:  product.item_id,
      name:     product.name,
      price:    product.price,
      unit:     product.unit,
      category: product.category,
    });
    success('Added to cart', product.name);
  }

  return (
    <article
      className={`card ${styles.card}`}
      style={{ animationDelay: `${index * 80}ms` }}
    >
      {/* Product image / placeholder */}
      <Link href={`/products/${product.id}--${slug}`} className={styles.imageWrap} tabIndex={-1} aria-hidden="true">
        <div className={styles.imagePlaceholder} style={{ position: 'relative' }}>
          <CatIcon size={40} strokeWidth={1.2} style={{ color: 'var(--gold-500)', opacity: 0.5 }} />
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
        <div className={styles.imageOverlay} />

        {/* Availability badge */}
        <div className={styles.availBadge}>
          {product.available ? (
            <span className="badge badge-success">Available</span>
          ) : (
            <span className="badge badge-muted">Contact Us</span>
          )}
        </div>

        {/* Category badge */}
        <div className={styles.catBadge}>
          <span className="badge badge-gold">{catLabel}</span>
        </div>
      </Link>

      {/* Info */}
      <div className={styles.body}>
        <Link href={`/products/${product.id}--${slug}`} className={styles.nameLink}>
          <h3 className={styles.name}>{product.name}</h3>
        </Link>

        {product.description && (
          <p className={styles.desc}>
            {product.description.length > 80
              ? product.description.slice(0, 80) + '…'
              : product.description}
          </p>
        )}

        {product.unit && (
          <p className={styles.unit}>Per: {product.unit}</p>
        )}

        {/* Price row */}
        <div className={styles.priceRow}>
          <span className={styles.price}>
            ₦{formatAmount(product.price)}
          </span>
        </div>

        {/* Action button */}
        {product.available ? (
          <button
            className={`btn btn-primary ${styles.actionBtn}`}
            onClick={handleAddToCart}
            id={`add-to-cart-${product.id}`}
          >
            <ShoppingCart size={15} />
            Add to Cart
          </button>
        ) : (
          <a
            href={`https://wa.me/2348000000000?text=${whatsappMsg}`}
            target="_blank"
            rel="noopener noreferrer"
            className={`btn btn-outline ${styles.actionBtn}`}
            id={`request-quote-${product.id}`}
          >
            <MessageCircle size={15} />
            Request Quote
          </a>
        )}
      </div>
    </article>
  );
}
