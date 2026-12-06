import type { Metadata } from 'next';
import Link from 'next/link';
import { Mail, MessageCircle, Phone } from 'lucide-react';
import { db } from '@/lib/db';

export const metadata: Metadata = {
  title: 'Contact AS Collection',
  description: 'Contact AS Collection by email, WhatsApp, or phone for help with products and orders.',
  alternates: { canonical: '/contact' },
};

export const dynamic = 'force-dynamic';

const DEFAULT_WHATSAPP = '923202032350';

export default async function ContactPage() {
  const settings = await db.storeSettings.findUnique({ where: { id: 'store' }, select: { whatsappNumber: true } });
  const configuredNumber = settings?.whatsappNumber.replace(/\D/g, '') || DEFAULT_WHATSAPP;
  const whatsappNumber = configuredNumber.startsWith('0')
    ? `92${configuredNumber.slice(1)}`
    : configuredNumber.startsWith('92')
      ? configuredNumber
      : `92${configuredNumber}`;
  const whatsappDisplay = whatsappNumber === DEFAULT_WHATSAPP ? '0320 203 2350' : `+${whatsappNumber}`;

  return <main className="page-wrap contact-page">
    <header className="contact-heading">
      <span className="eyebrow">CUSTOMER CARE</span>
      <h1>Contact AS Collection</h1>
      <p>Choose the way that works best for you. We’re happy to help with products and orders.</p>
    </header>
    <section className="contact-methods" aria-label="Contact options">
      <article className="contact-method">
        <Mail aria-hidden="true"/>
        <span className="eyebrow">EMAIL</span>
        <a href="mailto:ascollection221@gmail.com">ascollection221@gmail.com</a>
      </article>
      <article className="contact-method">
        <MessageCircle aria-hidden="true"/>
        <span className="eyebrow">WHATSAPP</span>
        <a href={`https://wa.me/${whatsappNumber}`} target="_blank" rel="noopener noreferrer">{whatsappDisplay}</a>
        <small>Opens a chat; review your message and press Send in WhatsApp.</small>
      </article>
      <article className="contact-method">
        <Phone aria-hidden="true"/>
        <span className="eyebrow">CALL US</span>
        <a href="tel:+923121205506">0312 120 5506</a>
      </article>
    </section>
    <p className="contact-order-link"><Link className="text-link" href="/account">Look up an existing order</Link></p>
  </main>;
}
