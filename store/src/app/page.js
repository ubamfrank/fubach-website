import Link from 'next/link';
import HeroSection from '@/components/home/HeroSection';
import FeaturedProducts from '@/components/home/FeaturedProducts';
import WhyChooseUs from '@/components/home/WhyChooseUs';
import Testimonials from '@/components/home/Testimonials';
import CTABanner from '@/components/home/CTABanner';
import CategoryGrid from '@/components/home/CategoryGrid';

export const metadata = {
  title: { absolute: 'Fubach Venture | Paints, POP & Building Materials, Lagos' },
  description: 'Paints, POP and gypsum cement, bonds and admixtures from our shop in Ajah, Lagos. See every price, pay online with Paystack, or order on WhatsApp.',
};

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <CategoryGrid />
      <FeaturedProducts />
      <WhyChooseUs />
      <Testimonials />
      <CTABanner />
    </>
  );
}
