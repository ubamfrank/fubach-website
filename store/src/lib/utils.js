/**
 * General utilities — Fubach Venture
 */

/** Format a number as Nigerian Naira */
export function formatNaira(amount) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

/** Format naira without the symbol (for display with ₦ in JSX) */
export function formatAmount(amount) {
  return Number(amount || 0).toLocaleString('en-NG');
}

/** Convert a product name to a URL-safe slug */
export function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim();
}

/** Capitalize first letter */
export function capitalize(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
}

/** Category display names */
export const CATEGORY_NAMES = {
  'paints':        'Paints',
  'pop-screeding': 'POP & Screeding',
  'accessories':   'Building Accessories',
  'tools':         'Tools & Equipment',
};

/** Category descriptions for SEO */
export const CATEGORY_DESCRIPTIONS = {
  'paints':        'Emulsion, gloss, Texcote, and specialty paints for interior and exterior use.',
  'pop-screeding': 'High-quality Plaster of Paris and screeding materials for smooth finishes.',
  'accessories':   'Essential building accessories, fittings, and supplies.',
  'tools':         'Professional tools and equipment for builders and painters.',
};

/** Paystack amount helper — Paystack uses kobo (×100) */
export function toKobo(naira) {
  return Math.round(naira * 100);
}

/** Generate a unique order reference */
export function generateRef() {
  return `FV-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
}

/** Clamp a number between min and max */
export function clamp(n, min, max) {
  return Math.min(Math.max(n, min), max);
}

/** Debounce a function */
export function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/** Format a date as "23 May 2026" */
export function formatDate(date) {
  return new Date(date).toLocaleDateString('en-NG', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/** Truncate a string to a max length */
export function truncate(str, max = 80) {
  if (!str) return '';
  return str.length > max ? str.slice(0, max).trimEnd() + '…' : str;
}
