import InfoPage from '@/components/layout/InfoPage';
import { SITE } from '@/lib/site';

export const metadata = {
  title: 'Privacy Policy',
  description: 'What personal information Fubach Venture collects when you order, why, who sees it, and your rights.',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <InfoPage
      title="Privacy Policy"
      updated={SITE.updated}
      intro={`${SITE.name} is a trading brand of ${SITE.legalName} (${SITE.rcNumber}). This page explains what we do with your personal information. It is written with the Nigeria Data Protection Act 2023 in mind.`}
    >
      <h2>What we collect</h2>
      <ul>
        <li>When you order: your name, email address, phone number and delivery address, and the items you bought.</li>
        <li>When you pay: Paystack handles your card or bank details. We never see or store them. We receive confirmation that you paid, and your payment reference.</li>
        <li>When you message us on WhatsApp, call or email: whatever you tell us.</li>
        <li>In your browser: your cart is saved on your own device so it is still there when you come back. We do not use it to track you.</li>
      </ul>

      <h2>Why we use it</h2>
      <ul>
        <li>To take your order, deliver it and tell you how it is going.</li>
        <li>To keep our sales and accounting records, which the law requires.</li>
        <li>To answer your questions and handle returns.</li>
      </ul>

      <h2>Who sees it</h2>
      <ul>
        <li>Paystack, to process your payment.</li>
        <li>Zoho, where we keep our accounting and stock records, including your order and contact details.</li>
        <li>Our staff and delivery drivers, only what they need to deliver your order.</li>
        <li>Authorities, if the law requires it.</li>
      </ul>
      <p>We do not sell your information.</p>

      <h2>How long we keep it</h2>
      <p>
        We keep order and accounting records for as long as tax and company law require. We keep messages only as long as we need them to help you.
      </p>

      <h2>Your rights</h2>
      <p>
        You can ask to see the information we hold about you, to correct it, or to delete it where the law allows.
        You can also object to how we use it. Email <a href={`mailto:${SITE.email}`}>{SITE.email}</a> and we will reply.
        If you are not happy with our answer, you can complain to the Nigeria Data Protection Commission.
      </p>

      <h2>Contact</h2>
      <p>
        {SITE.legalName}, {SITE.address}. Email <a href={`mailto:${SITE.email}`}>{SITE.email}</a>, phone <a href={`tel:${SITE.phoneTel}`}>{SITE.phoneDisplay}</a>.
      </p>
    </InfoPage>
  );
}
