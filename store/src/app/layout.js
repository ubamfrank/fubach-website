import { Inter } from 'next/font/google';
import './globals.css';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import WhatsAppWidget from '@/components/chat/WhatsAppWidget';
import CustomerServiceChat from '@/components/chat/CustomerServiceChat';
import MobileActionBar from '@/components/layout/MobileActionBar';
import CartProvider from '@/components/cart/CartProvider';
import ToastProvider from '@/components/ui/ToastProvider';
import { getMenuCategories } from '@/lib/categories';
import { safeJsonLd } from '@/lib/jsonld';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-inter',
  display: 'swap',
});

// Umami analytics. Pages are statically built, so these are plain constants, not env vars
// (the site id is public, not a secret). Proxied through /u by next.config.mjs.
const UMAMI = { src: '/u/script.js', id: 'f4d16f53-3a8b-4a80-96c1-12e9010fe2f5', host: '/u' };

export const metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://fubachventure.com'),
  title: {
    default: 'Fubach Venture | Paints, POP & Building Materials, Lagos',
    template: '%s | Fubach Venture',
  },
  description: 'Paints, POP and gypsum cement, bonds and admixtures from our shop in Ajah, Lagos. See every price, pay online with Paystack, or order on WhatsApp.',
  alternates: { canonical: '/' },
  keywords: ['POP cement Ajah', 'building materials Ajah', 'POP cement Lekki', 'screeding materials Lagos', 'paint store Ajah', 'Metro Bond', 'Top Bond', 'White Gips', 'Aliko Gips', 'Fubach Venture'],
  openGraph: {
    type: 'website',
    siteName: 'Fubach Venture',
    locale: 'en_NG',
    title: 'Fubach Venture | Paints, POP & Building Materials, Lagos',
    description: 'Paints, POP and gypsum cement, bonds and admixtures from our shop in Ajah, Lagos. See every price, pay online with Paystack, or order on WhatsApp.',
    images: [{ url: '/brand/og-image.png', width: 1200, height: 630, alt: 'Fubach Venture' }],
  },
  icons: {
    icon: '/favicon.ico',
  },
};

export default async function RootLayout({ children }) {
  const categories = await getMenuCategories();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": ["HardwareStore", "LocalBusiness"],
    "name": "Fubach Venture",
    "legalName": "Ubamfrank International Ltd",
    "description": "Building materials store in Ajah, Lagos selling POP cement (gypsum), screeding materials, fibre filler (filas), bonding agents, waterproof cement admixture and paints, with delivery around Ajah and Lekki.",
    "priceRange": "₦₦",
    "currenciesAccepted": "NGN",
    "paymentAccepted": "Cash, Bank transfer, Debit card, Credit card",
    "hasMap": "https://maps.google.com/?cid=5724523190363913446",
    "areaServed": ["Ajah", "Lekki", "Sangotedo", "Abraham Adesanya", "Badore", "Ado", "Lakowe", "Awoyaya", "Victoria Garden City", "Eti-Osa", "Ibeju-Lekki", "Lagos"].map((name) => ({ "@type": "Place", name })),
    "knowsAbout": ["POP cement", "Gypsum plaster", "Wall screeding", "POP ceiling", "Bonding agents", "Waterproof cement admixture", "Emulsion paint"],
    "image": "https://fubachventure.com/brand/logo-orange.png",
    "@id": "https://fubachventure.com/#localbusiness",
    "url": "https://fubachventure.com",
    "telephone": "+2348000000000",
    "email": "info@fubachventure.com",
    "contactPoint": {
      "@type": "ContactPoint",
      "telephone": "+2348000000000",
      "contactType": "customer service",
      "email": "shop@example.com"
    },
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "1 Sample Street",
      "addressLocality": "Ajah",
      "postalCode": "101245",
      "addressRegion": "Lagos State",
      "addressCountry": "NG"
    },
    "openingHoursSpecification": [
      {
        "@type": "OpeningHoursSpecification",
        "dayOfWeek": [
          "Monday",
          "Tuesday",
          "Wednesday",
          "Friday"
        ],
        "opens": "08:00",
        "closes": "18:00"
      },
      {
        "@type": "OpeningHoursSpecification",
        "dayOfWeek": "Thursday",
        "opens": "10:00",
        "closes": "18:00"
      },
      {
        "@type": "OpeningHoursSpecification",
        "dayOfWeek": "Saturday",
        "opens": "09:00",
        "closes": "18:00"
      }
    ],
    "sameAs": [
      "https://instagram.com/fubachventures",
      "https://maps.google.com/?cid=5724523190363913446",
      "https://tiktok.com/@fubachventures"
    ]
  };

  return (
    <html lang="en-NG">
      <body className={inter.variable}>
        <a href="#main" className="skip-link">Skip to content</a>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
        />
        {UMAMI.id && UMAMI.src && (
          <script
            defer
            src={UMAMI.src}
            data-website-id={UMAMI.id}
            data-host-url={UMAMI.host}
            data-do-not-track="true"
          />
        )}
        <CartProvider>
          <ToastProvider>
            <Navbar categories={categories} />
            <main id="main" style={{ minHeight: '100vh' }}>
              {children}
            </main>
            <Footer categories={categories} />
            <WhatsAppWidget />
            <CustomerServiceChat />
            <MobileActionBar />
          </ToastProvider>
        </CartProvider>
      </body>
    </html>
  );
}
