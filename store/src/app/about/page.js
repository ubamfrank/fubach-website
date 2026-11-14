import Link from 'next/link';
import { ShieldCheck, Users, Target, Award } from 'lucide-react';
import styles from './AboutPage.module.css';

export const metadata = {
  title: 'About Us',
  description: 'Fubach Venture is a building-materials shop in Ajah, Lagos selling paints, POP and gypsum cement, bonds and admixtures.',
  alternates: { canonical: '/about' },
};

const VALUES = [
  { icon: ShieldCheck, title: 'Quality First', desc: 'We never compromise on the quality of our products. Every item on our shelves meets our strict standards.' },
  { icon: Users,       title: 'Customer-Centric', desc: 'Our customers\' success is our success. We go above and beyond to ensure satisfaction on every order.' },
  { icon: Target,      title: 'Fair Pricing',    desc: 'Quality shouldn\'t cost a fortune. We work with manufacturers directly to offer the best market prices.' },
  { icon: Award,       title: 'Easy Ordering', desc: 'Browse online, pay through Paystack, or message us on WhatsApp. We confirm your order and arrange delivery in Lagos.' },
];

export default function AboutPage() {
  return (
    <div className={styles.wrapper}>
      {/* Hero */}
      <div className={styles.hero}>
        <div className={styles.heroBg} aria-hidden="true" />
        <div className="container">
          <p className="section-label">About Us</p>
          <h1 className={styles.heroTitle}>
            Building Nigeria&apos;s Future,<br />
            <span className="text-gradient">One Project at a Time</span>
          </h1>
          <p className={styles.heroSub}>
            Fubach Venture supplies paints, POP and gypsum cement, bonds and admixtures to
            contractors, developers, and homeowners from our shop in Ajah, Lagos.
          </p>
        </div>
      </div>

      {/* Story */}
      <section className="section">
        <div className="container">
          <div className={styles.storyGrid}>
            <div>
              <p className="section-label">Our Story</p>
              <h2 className={styles.storyTitle}>Started Small, Built Big</h2>
              <p className={styles.storyText}>
                Fubach Venture was founded with a simple mission: make quality building
                materials accessible to every Nigerian builder and homeowner, at fair prices.
              </p>
              <p className={styles.storyText}>
                We are a building-materials shop at 1 Sample Street, Ajah, Lagos. We stock paints,
                POP and gypsum cement, tile and wall bonds, and admixtures, and you can see
                the current price of every product on this site.
              </p>
              <p className={styles.storyText}>
                Our team understands the Nigerian construction industry inside out. We know
                the materials that work, the brands that last, and the prices that are fair.
                That expertise is what sets us apart.
              </p>
            </div>

          </div>
        </div>
      </section>

      {/* Values */}
      <section className={`section ${styles.valuesSection}`}>
        <div className="container">
          <div className={styles.header}>
            <p className="section-label">What We Stand For</p>
            <h2 className={styles.valuesTitle}>Our Core Values</h2>
          </div>
          <div className="grid-2">
            {VALUES.map((v) => {
              const Icon = v.icon;
              return (
                <div key={v.title} className={`card ${styles.valueCard}`}>
                  <div className={styles.valueIcon}>
                    <Icon size={22} style={{ color: 'var(--gold-400)' }} strokeWidth={1.8} />
                  </div>
                  <div>
                    <h3 className={styles.valueTitle}>{v.title}</h3>
                    <p className={styles.valueDesc}>{v.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className={`section-sm ${styles.ctaSection}`}>
        <div className="container">
          <div className={styles.cta}>
            <h2 className={styles.ctaTitle}>Ready to work with us?</h2>
            <p className={styles.ctaDesc}>
              Browse our full catalogue or get in touch for a custom quote.
            </p>
            <div className={styles.ctaBtns}>
              <Link href="/products" className="btn btn-primary btn-lg" id="about-shop-btn">
                Browse Products
              </Link>
              <Link href="/contact" className="btn btn-outline btn-lg" id="about-contact-btn">
                Contact Us
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
