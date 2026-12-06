import type { Metadata } from 'next';
import './globals.css';
import { CartProvider } from '@/components/cart-context';
import { Header } from '@/components/header';
import { Footer } from '@/components/footer';
import { WhatsAppFloat } from '@/components/whatsapp-float';
import { CurrencyNotice, CurrencyProvider } from '@/components/currency-provider';
import { SITE_NAME, absoluteUrl, jsonLd, siteOrigin } from '@/lib/seo';

const description = 'AS Collection — premium Pakistani women’s fashion. Shop new arrivals, everyday silhouettes, and wholesale orders with delivery across Pakistan.';

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  title: {
    default: `${SITE_NAME} | Pakistani Fashion`,
    template: `%s | ${SITE_NAME}`,
  },
  description,
  applicationName: SITE_NAME,
  openGraph: {
    type: 'website',
    siteName: SITE_NAME,
    locale: 'en_PK',
    title: `${SITE_NAME} | Pakistani Fashion`,
    description,
    images: [{ url: '/homepage-hero.png', alt: 'AS Collection Pakistani fashion' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${SITE_NAME} | Pakistani Fashion`,
    description,
    images: ['/homepage-hero.png'],
  },
  robots: { index: true, follow: true },
};

const siteJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${siteOrigin()}/#organization`,
      name: SITE_NAME,
      url: siteOrigin(),
      logo: absoluteUrl('/as-logo.png'),
      telephone: '+923121205506',
      email: 'ascollection221@gmail.com',
      contactPoint: {
        '@type': 'ContactPoint',
        telephone: '+923121205506',
        email: 'ascollection221@gmail.com',
        contactType: 'customer service',
        areaServed: 'PK',
        availableLanguage: ['English', 'Urdu'],
      },
      sameAs: [
        'https://www.instagram.com/as_collection_63?bqrl=YXkwenFrbG41Njdn',
        'https://www.facebook.com/profile.php?id=100090587501987',
      ],
    },
    {
      '@type': 'WebSite',
      name: SITE_NAME,
      url: siteOrigin(),
    },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(siteJsonLd) }} />
        <CartProvider>
          <CurrencyProvider>
            <Header />
            <CurrencyNotice />
            {children}
            <Footer />
            <WhatsAppFloat />
          </CurrencyProvider>
        </CartProvider>
      </body>
    </html>
  );
}
