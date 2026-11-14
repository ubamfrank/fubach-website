import Link from 'next/link';
import { Paintbrush, Layers, Wrench, Package } from 'lucide-react';
import { getMenuCategories } from '@/lib/categories';
import styles from './CategoryGrid.module.css';

const CATEGORIES = [
  {
    id: 'paints',
    label: 'Paints',
    description: 'Wall and POP paints',
    icon: Paintbrush,
    href: '/products?category=paints',
    color: '#f26a1b',
    bg: 'rgba(242,106,27,0.08)',
  },
  {
    id: 'pop-screeding',
    label: 'POP & Screeding',
    description: 'POP and gypsum cement',
    icon: Layers,
    href: '/products?category=pop-screeding',
    color: '#60a5fa',
    bg: 'rgba(96,165,250,0.08)',
  },
  {
    id: 'accessories',
    label: 'Building Accessories',
    description: 'Bonds, fibre and admixtures',
    icon: Package,
    href: '/products?category=accessories',
    color: '#34d399',
    bg: 'rgba(52,211,153,0.08)',
  },
  {
    id: 'tools',
    label: 'Tools & Equipment',
    description: 'Brushes, rollers, professional sets',
    icon: Wrench,
    href: '/products?category=tools',
    color: '#f87171',
    bg: 'rgba(248,113,113,0.08)',
  },
];

export default async function CategoryGrid() {
  const present = new Set((await getMenuCategories()).map((c) => c.id));
  return (
    <section className={`section-sm ${styles.section}`}>
      <div className="container">
        <div className={styles.header}>
          <p className="section-label">Shop by Category</p>
          <h2 className={styles.title}>Browse by category</h2>
        </div>

        <div className={styles.grid}>
          {CATEGORIES.filter((c) => present.has(c.id)).map((cat, i) => {
            const Icon = cat.icon;
            return (
              <Link
                key={cat.id}
                href={cat.href}
                className={`card ${styles.card}`}
                style={{ '--cat-color': cat.color, '--cat-bg': cat.bg, animationDelay: `${i * 80}ms` }}
                id={`category-${cat.id}`}
              >
                <div className={styles.iconWrap} style={{ background: cat.bg }}>
                  <Icon size={24} style={{ color: cat.color }} strokeWidth={1.8} />
                </div>
                <div>
                  <h3 className={styles.catLabel}>{cat.label}</h3>
                  <p className={styles.catDesc}>{cat.description}</p>
                </div>
                <div className={styles.arrow} aria-hidden="true">→</div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
