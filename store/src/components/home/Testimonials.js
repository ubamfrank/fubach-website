'use client';

import { useState, useEffect } from 'react';
import { Star } from 'lucide-react';
import styles from './Testimonials.module.css';


const GoogleIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
  </svg>
);

function StarRating({ rating, size = 13 }) {
  return (
    <div style={{ display: 'flex', gap: '2px' }} aria-label={`${rating} out of 5 stars`}>
      {[...Array(5)].map((_, i) => (
        <Star
          key={i}
          size={size}
          fill={i < rating ? '#FBBC05' : 'none'}
          style={{ color: '#FBBC05' }}
        />
      ))}
    </div>
  );
}

export default function Testimonials() {
  const [reviewsData, setReviewsData] = useState({
    rating: 0,
    user_ratings_total: 0,
    reviews: [],
  });

  const mapSearchUrl = "https://www.google.com/maps/search/?api=1&query=Fubach+Venture";

  useEffect(() => {
    async function fetchReviews() {
      try {
        const res = await fetch('/api/google-reviews');
        if (res.ok) {
          const data = await res.json();
          // Map google schema shapes to our local Testimonial card shapes
          const mappedReviews = (data.reviews || []).map((r) => ({
            name: r.author_name || 'Verified Customer',
            role: 'Google Local Guide',
            initials: (r.author_name || 'C').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase(),
            color: '#f26a1b',
            rating: r.rating || 5,
            date: r.relative_time_description || 'Recent',
            text: r.text,
            avatar: r.profile_photo_url || null,
          }));

          setReviewsData({
            rating: data.rating || 0,
            user_ratings_total: data.user_ratings_total || 0,
            reviews: mappedReviews,
          });
        }
      } catch (err) {
        console.error('Failed to load dynamic reviews', err);
      }
    }
    fetchReviews();
  }, []);

  // No real Google reviews loaded (no API key, or none yet): never invent one.
  // Show an honest call to action instead of an empty gap.
  if (reviewsData.reviews.length === 0) {
    return (
      <section className="section">
        <div className="container" style={{ textAlign: 'center' }}>
          <GoogleIcon size={32} />
          <h2 className={styles.title}>Bought from us? Tell others.</h2>
          <p className={styles.sub} style={{ margin: '0 auto var(--space-5)' }}>
            Your Google review helps other builders in Ajah find us.
          </p>
          <a
            href="https://g.page/r/CeZ8IAaDl3FPEBM/review"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary"
            id="google-review-cta-btn"
          >
            Leave a Google review
          </a>
        </div>
      </section>
    );
  }

  return (
    <section className="section">
      <div className="container">

        {/* Google Reviews Summary Header */}
        <div className={styles.summaryBox}>
          <div className={styles.googleBrand}>
            <GoogleIcon size={32} />
            <div className={styles.brandText}>
              <h3 className={styles.brandTitle}>Google Reviews</h3>
              <p className={styles.brandStatus}>Official Listing (shop@example.com)</p>
            </div>
          </div>

          <div className={styles.scoreBlock}>
            <div className={styles.ratingNum}>
              <span>{Number(reviewsData.rating).toFixed(1)}</span>
              <StarRating rating={Math.round(reviewsData.rating)} size={20} />
            </div>
            <p className={styles.totalReviews}>
              {`Based on ${reviewsData.user_ratings_total} Google ${reviewsData.user_ratings_total === 1 ? 'rating' : 'ratings'}`}
            </p>
          </div>

          <div className={styles.ctaRow}>
            <a
              href={mapSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-primary"
              id="google-write-review-btn"
            >
              Write a Review
            </a>
            <a
              href={mapSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline"
              id="google-read-reviews-btn"
            >
              Read on Google Maps
            </a>
          </div>
        </div>

        <div className={styles.header}>
          <p className="section-label" style={{ justifyContent: 'center' }}>Testimonials</p>
          <h2 className={styles.title}>What Our Customers Say</h2>
          <p className={styles.sub}>
            Our rating on Google is {Number(reviewsData.rating).toFixed(1)}. Read what customers wrote below, or leave your own.
          </p>
        </div>

        {/* Center alignment for reviews card grid */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)', alignItems: 'center', marginTop: 'var(--space-6)' }}>
          {reviewsData.reviews.map((t, i) => (
            <div
              key={t.name + i}
              className={`card ${styles.card}`}
              style={{ animationDelay: `${i * 80}ms`, maxWidth: '600px', width: '100%' }}
            >
              <div className={styles.cardHeader}>
                <StarRating rating={t.rating} />
                <span className={styles.verifiedBadge}>
                  <GoogleIcon size={12} />
                  <span>Verified Google Review</span>
                </span>
              </div>

              <blockquote className={styles.quote}>&ldquo;{t.text}&rdquo;</blockquote>

              <div className={styles.author}>
                {t.avatar ? (
                  <img src={t.avatar} alt={t.name} className={styles.avatar} style={{ border: 'none' }} />
                ) : (
                  <div
                    className={styles.avatar}
                    style={{ background: `${t.color}20`, color: t.color, border: `1px solid ${t.color}40` }}
                    aria-hidden="true"
                  >
                    {t.initials}
                  </div>
                )}
                <div style={{ flex: 1 }}>
                  <p className={styles.authorName}>{t.name}</p>
                  <p className={styles.authorRole}>{t.role}</p>
                </div>
                <span className={styles.reviewDate}>{t.date}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
