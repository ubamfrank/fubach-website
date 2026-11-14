'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useCart } from '@/components/cart/CartProvider';
import {
  ShoppingCart,
  Menu,
  X,
  ChevronDown,
  Phone,
  Search,
  Paintbrush,
} from 'lucide-react';
import styles from './Navbar.module.css';

const staticLinks = [
  { label: 'About', href: '/about' },
  { label: 'Blog', href: '/blog' },
  { label: 'Contact', href: '/contact' },
];

export default function Navbar({ categories = [] }) {
  const navLinks = [
    {
      label: 'Products',
      href: '/products',
      children: [{ label: 'All Products', href: '/products' }, ...categories],
    },
    ...staticLinks,
  ];

  const [scrolled, setScrolled]       = useState(false);
  const [mobileOpen, setMobileOpen]   = useState(false);
  const [activeDropdown, setActiveDropdown] = useState(null);
  const { itemCount } = useCart();
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setActiveDropdown(null);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileOpen(false);
    setActiveDropdown(null);
  }, []);

  return (
    <>
      <header className={`${styles.navbar} ${scrolled ? styles.scrolled : ''}`}>
        <div className="container">
          <nav className={styles.navInner}>
            {/* Logo */}
            <Link href="/" className={styles.logo} aria-label="Fubach Venture Home">
              <img
                src="/brand/logo-orange.png"
                alt="Fubach Venture"
                width={150}
                height={40}
                className={styles.logoImage}
              />
            </Link>

            {/* Desktop nav links */}
            <ul className={styles.navLinks} ref={dropdownRef}>
              {navLinks.map((link) => (
                <li key={link.label} className={styles.navItem}>
                  {link.children ? (
                    <>
                      <button
                        className={styles.navBtn}
                        onClick={() =>
                          setActiveDropdown(activeDropdown === link.label ? null : link.label)
                        }
                        aria-expanded={activeDropdown === link.label}
                        aria-haspopup="true"
                      >
                        {link.label}
                        <ChevronDown
                          size={14}
                          className={`${styles.chevron} ${activeDropdown === link.label ? styles.chevronOpen : ''}`}
                        />
                      </button>
                      {activeDropdown === link.label && (
                        <div className={styles.dropdown} role="menu">
                          {link.children.map((child) => (
                            <Link
                              key={child.label}
                              href={child.href}
                              className={styles.dropdownItem}
                              role="menuitem"
                              onClick={() => setActiveDropdown(null)}
                            >
                              {child.label}
                            </Link>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <Link href={link.href} className={styles.navLink}>
                      {link.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>

            {/* Right actions */}
            <div className={styles.navActions}>
              <form action="/products" method="get" role="search" className={styles.searchForm}>
                <label htmlFor="site-search" className={styles.srOnly}>Search products</label>
                <Search size={14} aria-hidden="true" />
                <input id="site-search" name="q" type="search" placeholder="Search products" className={styles.searchInput} />
              </form>

              <a
                href="tel:+2348000000000"
                className={styles.phoneLink}
                aria-label="Call Fubach Venture"
              >
                <Phone size={14} />
                <span>Call Us</span>
              </a>

              <Link href="/cart" className={styles.cartBtn} aria-label={`Cart, ${itemCount} items`} id="navbar-cart-btn">
                <ShoppingCart size={18} />
                {itemCount > 0 && (
                  <span className={styles.cartBadge} aria-live="polite">
                    {itemCount > 99 ? '99+' : itemCount}
                  </span>
                )}
              </Link>

              <Link href="/products" className="btn btn-primary btn-sm" id="navbar-shop-btn">
                Shop Now
              </Link>

              {/* Mobile hamburger */}
              <button
                className={styles.hamburger}
                onClick={() => setMobileOpen(!mobileOpen)}
                aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={mobileOpen}
              >
                {mobileOpen ? <X size={22} /> : <Menu size={22} />}
              </button>
            </div>
          </nav>
        </div>
      </header>

      {/* Mobile menu overlay */}
      {mobileOpen && (
        <div className={styles.mobileOverlay} onClick={() => setMobileOpen(false)} />
      )}

      {/* Mobile menu panel */}
      <div className={`${styles.mobileMenu} ${mobileOpen ? styles.mobileMenuOpen : ''}`}>
        <div className={styles.mobileMenuInner}>
          <Link href="/" className={styles.mobileLogo} aria-label="Fubach Venture Home" onClick={() => setMobileOpen(false)}>
            <img src="/brand/logo-orange.png" alt="Fubach Venture" width={188} height={50} />
          </Link>
          <form action="/products" method="get" role="search" className={styles.mobileSearch}>
            <label htmlFor="mobile-search" className={styles.srOnly}>Search products</label>
            <input id="mobile-search" name="q" type="search" placeholder="Search products" className={styles.mobileSearchInput} />
          </form>
          {navLinks.map((link) => (
            <div key={link.label}>
              {link.children ? (
                <>
                  <button
                    className={styles.mobileSectionTitle}
                    onClick={() =>
                      setActiveDropdown(activeDropdown === link.label ? null : link.label)
                    }
                  >
                    {link.label}
                    <ChevronDown
                      size={14}
                      className={`${styles.chevron} ${activeDropdown === link.label ? styles.chevronOpen : ''}`}
                    />
                  </button>
                  {activeDropdown === link.label && (
                    <div className={styles.mobileChildren}>
                      {link.children.map((child) => (
                        <Link
                          key={child.label}
                          href={child.href}
                          className={styles.mobileLink}
                          onClick={() => setMobileOpen(false)}
                        >
                          {child.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <Link
                  href={link.href}
                  className={styles.mobileLinkTop}
                  onClick={() => setMobileOpen(false)}
                >
                  {link.label}
                </Link>
              )}
            </div>
          ))}
          <div className={styles.mobileCta}>
            <Link href="/products" className="btn btn-primary" onClick={() => setMobileOpen(false)} id="mobile-shop-btn">
              Shop All Products
            </Link>
            <a href="https://wa.me/2348000000000" className="btn btn-outline" target="_blank" rel="noopener noreferrer" id="mobile-whatsapp-btn">
              WhatsApp Us
            </a>
          </div>
        </div>
      </div>
    </>
  );
}
