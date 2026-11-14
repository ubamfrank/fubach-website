import Link from 'next/link';
import {
  Paintbrush,
  Phone,
  Mail,
  MapPin,
  Clock,
  ArrowRight,
} from 'lucide-react';
import { SITE } from '@/lib/site';
import styles from './Footer.module.css';

const companyLinks = [
  { label: 'About Us', href: '/about' },
  { label: 'Contact', href: '/contact' },
  { label: 'Building Materials in Ajah & Lekki', href: '/building-materials-ajah-lekki' },
  { label: 'Building Guides', href: '/blog' },
  { label: 'How to Order & FAQ', href: '/faq' },
  { label: 'Delivery', href: '/delivery' },
  { label: 'Returns & Refunds', href: '/returns' },
];

export default function Footer({ categories = [] }) {
  const footerLinks = {
    products: [{ label: 'All Products', href: '/products' }, ...categories],
    company: companyLinks,
  };

  const year = new Date().getFullYear();

  return (
    <footer className={styles.footer}>
      {/* Gold gradient top border */}
      <div className={styles.topBorder} />

      <div className="container">
        {/* Main footer grid */}
        <div className={styles.grid}>
          {/* Brand column */}
          <div className={styles.brandCol}>
            <Link href="/" className={styles.logo}>
              <img
                src="/brand/logo-orange.png"
                alt="Fubach Venture"
                width={165}
                height={44}
                className={styles.logoImage}
              />
            </Link>

            <p className={styles.tagline}>
              Building materials from our shop in Ajah, Lagos: paints, POP and gypsum cement, bonds and admixtures.
            </p>

            <div className={styles.socialLinks}>
              {/* Facebook removed for now (Francis, 18 Oct 2026). Restore from git history when the page is ready. */}
              <a href="https://instagram.com/fubachventures" target="_blank" rel="noopener noreferrer" className={styles.socialBtn} aria-label="Instagram">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
              </a>
              <a href="https://tiktok.com/@fubachventures" target="_blank" rel="noopener noreferrer" className={styles.socialBtn} aria-label="TikTok">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.32 6.32 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.69a8.18 8.18 0 0 0 4.78 1.52V6.76a4.85 4.85 0 0 1-1.01-.07z"/></svg>
              </a>
            </div>
          </div>

          {/* Products column */}
          <div>
            <h4 className={styles.colTitle}>Products</h4>
            <ul className={styles.linkList}>
              {footerLinks.products.map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className={styles.footerLink}>
                    <ArrowRight size={12} />
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company column */}
          <div>
            <h4 className={styles.colTitle}>Company</h4>
            <ul className={styles.linkList}>
              {footerLinks.company.map((link) => (
                <li key={link.label}>
                  <Link href={link.href} className={styles.footerLink}>
                    <ArrowRight size={12} />
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact column */}
          <div>
            <h4 className={styles.colTitle}>Get In Touch</h4>
            <ul className={styles.contactList}>
              <li>
                <a href="tel:+2348000000000" className={styles.contactItem}>
                  <Phone size={14} />
                  <span>+234 800 000 0000</span>
                </a>
              </li>
              <li>
                <a href="mailto:info@fubachventure.com" className={styles.contactItem}>
                  <Mail size={14} />
                  <span>info@fubachventure.com</span>
                </a>
              </li>
              <li>
                <a href="mailto:shop@example.com" className={styles.contactItem}>
                  <Mail size={14} />
                  <span>shop@example.com</span>
                </a>
              </li>
              <li>
                <div className={styles.contactItem}>
                  <MapPin size={14} />
                  <span>1 Sample Street, Ajah, Lagos State</span>
                </div>
              </li>
              <li>
                <div className={styles.contactItem}>
                  <Clock size={14} />
                  <span>
                    Mon–Wed, Fri: 8am–6pm<br />
                    Thu: 10am–6pm<br />
                    Sat: 9am–6pm<br />
                    Sun: Closed
                  </span>
                </div>
              </li>
            </ul>

            <a
              href="https://wa.me/2348000000000?text=Hi%20Fubach%20Venture!%20I%27d%20like%20to%20make%20an%20enquiry."
              target="_blank"
              rel="noopener noreferrer"
              className={styles.whatsappBtn}
              id="footer-whatsapp-btn"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893A11.821 11.821 0 0020.885 3.488"/>
              </svg>
              Chat on WhatsApp
            </a>
          </div>
        </div>

        {/* Bottom bar */}
        <div className={styles.bottomBar}>
          <p className={styles.copyright}>
            &copy; {year} {SITE.name}, a trading brand of {SITE.legalName} ({SITE.rcNumber}). All rights reserved.
          </p>
          <div className={styles.bottomLinks}>
            <Link href="/privacy" className={styles.bottomLink}>Privacy Policy</Link>
            <span className={styles.dot}>·</span>
            <Link href="/terms" className={styles.bottomLink}>Terms of Service</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
