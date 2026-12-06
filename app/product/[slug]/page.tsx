import { db } from '@/lib/db';
import { notFound } from 'next/navigation';
import { ProductDetails } from '@/components/product-details';
import type { ProductDetailsRecord } from '@/lib/storefront-types';
import { parseInternationalCountries } from '@/lib/shipping';
import { safepayStatus } from '@/lib/payments/safepay';
import type { Metadata } from 'next';
import { absoluteUrl, jsonLd, metaDescription } from '@/lib/seo';
import { productJsonLd } from '@/lib/structured-data';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await db.product.findUnique({ where: { slug, active: true }, include: { category: { select: { active: true } } } });
  if (!product || !product.category.active) return { title: 'Product not found', robots: { index: false, follow: false } };
  return {
    title: product.name,
    description: metaDescription(product.description, `${product.name} from AS Collection.`),
    alternates: { canonical: absoluteUrl(`/product/${product.slug}`) },
    openGraph: { type: 'website', title: product.name, description: metaDescription(product.description, `${product.name} from AS Collection.`), url: absoluteUrl(`/product/${product.slug}`) },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [product, settings] = await Promise.all([
    db.product.findUnique({ where: { slug, active: true }, include: { category: true, variants: true } }),
    db.storeSettings.findUnique({ where: { id: 'store' } }),
  ]);
  if (!product || !product.category.active) notFound();

  const gateway = safepayStatus();
  const internationalCountries = parseInternationalCountries(settings?.internationalCountries).join(', ');
  const internationalCheckoutReady = Boolean(settings?.internationalShippingEnabled && internationalCountries && gateway.cardPaymentsEnabled && gateway.cardPaymentEnvironment === 'production');

  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ '@context': 'https://schema.org', ...productJsonLd(product) }) }} />
    <ProductDetails
    product={JSON.parse(JSON.stringify(product)) as ProductDetailsRecord}
    customStitchingEnabled={settings?.customStitchingEnabled ?? true}
    deliveryFee={settings?.deliveryFee ?? 250}
    deliveryFeeUsdCents={settings?.deliveryFeeUsdCents ?? null}
    freeDeliveryThreshold={settings?.freeDeliveryThreshold ?? 10000}
    freeDeliveryThresholdUsdCents={settings?.freeDeliveryThresholdUsdCents ?? null}
    internationalCountries={internationalCountries}
    internationalDeliveryDays={settings?.internationalDeliveryDays ?? '12–15 days'}
    internationalCheckoutReady={internationalCheckoutReady}
    />
  </>;
}
