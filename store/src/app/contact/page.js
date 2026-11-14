import { contactMailConfigFromEnv } from '@/lib/contact';
import ContactPageClient from './ContactPageClient';

// SMTP settings exist only at runtime on the server, so decide on every request
export const dynamic = 'force-dynamic';

/**
 * The "Send a Message" form shows only when the contact email (SMTP) is set up.
 * Until then visitors see WhatsApp, phone and email instead of a form that cannot send.
 */
export default function ContactPage() {
  return <ContactPageClient formEnabled={contactMailConfigFromEnv(process.env).ready} />;
}
