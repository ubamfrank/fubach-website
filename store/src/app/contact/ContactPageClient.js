'use client';

import { useState } from 'react';
import { Phone, Mail, MapPin, Clock, Send, MessageCircle } from 'lucide-react';
import { useToast } from '@/components/ui/ToastProvider';
import styles from './ContactPage.module.css';

// `website` is the hidden honeypot field (see /api/contact)
const EMPTY_FORM = { name: '', email: '', phone: '', message: '', website: '' };

export default function ContactPageClient({ formEnabled = false }) {
  const { success, error: toastError } = useToast();
  const [form, setForm] = useState(EMPTY_FORM);
  const [sending, setSending] = useState(false);

  function handleChange(e) {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      toastError('Missing Fields', 'Please fill in all required fields.');
      return;
    }
    setSending(true);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) {
        toastError('Message Not Sent', data.error || 'Something went wrong. Please try again, or call or WhatsApp us on +234 800 000 0000.');
        return;
      }
      success('Message Sent!', 'We\'ll get back to you within 24 hours.');
      setForm(EMPTY_FORM);
    } catch {
      toastError('Message Not Sent', 'We could not reach the server. Check your connection and try again, or call or WhatsApp us on +234 800 000 0000.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className={styles.wrapper}>
      {/* Hero */}
      <div className={styles.hero}>
        <div className="container">
          <p className="section-label">Contact</p>
          <h1 className={styles.heroTitle}>We&apos;re Here to Help</h1>
          <p className={styles.heroSub}>
            Got a question, need a quote, or want to place a bulk order?
            Reach out and we will get back to you.
          </p>
        </div>
      </div>

      <div className="container">
        <div className={styles.layout}>
          {/* Contact form */}
          <div>
            {formEnabled ? (
            <div className={`card ${styles.formCard}`}>
              <h2 className={styles.formTitle}>Send a Message</h2>
              <form onSubmit={handleSubmit} noValidate>
                <div className={styles.row}>
                  <div className="field">
                    <label className="label" htmlFor="contact-name">Full Name *</label>
                    <input className="input" id="contact-name" name="name" type="text" placeholder="John Doe" value={form.name} onChange={handleChange} maxLength={100} autoComplete="name" required />
                  </div>
                  <div className="field">
                    <label className="label" htmlFor="contact-email">Email Address *</label>
                    <input className="input" id="contact-email" name="email" type="email" placeholder="john@example.com" value={form.email} onChange={handleChange} maxLength={254} autoComplete="email" required />
                  </div>
                </div>
                <div className="field">
                  <label className="label" htmlFor="contact-phone">Phone Number</label>
                  <input className="input" id="contact-phone" name="phone" type="tel" placeholder="+234 800 000 0000" value={form.phone} onChange={handleChange} maxLength={30} autoComplete="tel" />
                </div>
                <div className="field">
                  <label className="label" htmlFor="contact-message">Message *</label>
                  <textarea
                    className={`input ${styles.textarea}`}
                    id="contact-message"
                    name="message"
                    placeholder="Tell us what you need — product enquiry, bulk order, delivery question…"
                    value={form.message}
                    onChange={handleChange}
                    required
                    minLength={10}
                    maxLength={5000}
                    rows={5}
                  />
                </div>
                {/* Honeypot: hidden from people, bots fill it in and their message is dropped */}
                <div aria-hidden="true" style={{ position: 'absolute', left: '-10000px', width: 1, height: 1, overflow: 'hidden' }}>
                  <label htmlFor="contact-website">Leave this field empty</label>
                  <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" value={form.website} onChange={handleChange} />
                </div>
                <button type="submit" className="btn btn-primary" disabled={sending} style={{ width: '100%', justifyContent: 'center' }} id="contact-submit-btn">
                  {sending ? 'Sending…' : <><Send size={15} /> Send Message</>}
                </button>
              </form>
            </div>
            ) : (
            <div className={`card ${styles.formCard}`} id="contact-no-form">
              <h2 className={styles.formTitle}>Send Us a Message</h2>
              <p style={{ marginBottom: 'var(--space-4)' }}>
                The quickest way to reach us is WhatsApp. You can also call us or send an email,
                and we will get back to you within 24 hours.
              </p>
              <a
                href="https://wa.me/2348000000000?text=Hi%20Fubach%20Venture!%20I%27d%20like%20to%20enquire%20about%20your%20products."
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary"
                style={{ width: '100%', justifyContent: 'center', marginBottom: 'var(--space-3)' }}
              >
                <MessageCircle size={15} /> Message us on WhatsApp
              </a>
              <a href="tel:+2348000000000" className="btn btn-outline" style={{ width: '100%', justifyContent: 'center', marginBottom: 'var(--space-3)' }}>
                <Phone size={15} /> Call +234 800 000 0000
              </a>
              <a href="mailto:info@fubachventure.com" className="btn btn-outline" style={{ width: '100%', justifyContent: 'center' }}>
                <Mail size={15} /> Email info@fubachventure.com
              </a>
            </div>
            )}
          </div>

          {/* Contact info */}
          <aside className={styles.info}>
            <div className={`card ${styles.infoCard}`}>
              <h3 className={styles.infoTitle}>Contact Details</h3>
              <ul className={styles.contactList}>
                <li>
                  <div className={styles.contactIcon}><Phone size={16} /></div>
                  <div>
                    <p className={styles.contactLabel}>Phone</p>
                    <a href="tel:+2348000000000" className={styles.contactValue}>+234 800 000 0000</a>
                  </div>
                </li>
                <li>
                  <div className={styles.contactIcon}><Mail size={16} /></div>
                  <div>
                    <p className={styles.contactLabel}>Email</p>
                <a href="mailto:info@fubachventure.com" className={styles.contactValue}>info@fubachventure.com</a>
                    <a href="mailto:shop@example.com" className={styles.contactValue} style={{ display: 'block' }}>shop@example.com</a>
                  </div>
                </li>
                <li>
                  <div className={styles.contactIcon}><MapPin size={16} /></div>
                  <div>
                    <p className={styles.contactLabel}>Location</p>
                    <p className={styles.contactValue}>1 Sample Street, Ajah, Lagos State</p>
                    <a
                      href="https://www.google.com/maps/search/?api=1&query=1+Sample+Street+Ajah+Lagos+Fubach+Venture"
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontSize: '0.8rem', color: 'var(--gold-500)', textDecoration: 'underline', marginTop: '4px', display: 'inline-block' }}
                    >
                      Open in Google Maps
                    </a>
                  </div>
                </li>
                <li>
                  <div className={styles.contactIcon}><Clock size={16} /></div>
                  <div>
                    <p className={styles.contactLabel}>Business Hours</p>
                    <p className={styles.contactValue}>Mon–Wed, Fri: 8am–6pm</p>
                    <p className={styles.contactValue}>Thursday: 10am–6pm</p>
                    <p className={styles.contactValue}>Saturday: 9am–6pm</p>
                    <p className={styles.contactValue}>Sunday: Closed</p>
                  </div>
                </li>
              </ul>
            </div>

            {/* WhatsApp CTA */}
            <div className={`card ${styles.whatsappCard}`}>
              <p className={styles.waTitle}>Prefer WhatsApp?</p>
              <p className={styles.waDesc}>For fastest response, message us directly on WhatsApp. Our team is typically available during business hours.</p>
              <a
                href="https://wa.me/2348000000000?text=Hi%20Fubach%20Venture!%20I%27d%20like%20to%20enquire%20about%20your%20products."
                target="_blank"
                rel="noopener noreferrer"
                className={styles.waBtn}
                id="contact-whatsapp-btn"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893A11.821 11.821 0 0020.885 3.488"/>
                </svg>
                Chat on WhatsApp
              </a>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
