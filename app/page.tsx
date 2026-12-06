import Link from 'next/link';
import Image from 'next/image';
import { db } from '@/lib/db';
import { getProductImages } from '@/lib/product-images';
import { kidsCollectionLast } from '@/lib/category-order';
import { money } from '@/lib/money';
import { HomeProductCarousel } from '@/components/home-product-carousel';
import { HeroStorefrontVisual } from '@/components/hero-storefront-visual';
import { CustomerReviews } from '@/components/customer-reviews';
import { ReelsSection } from '@/components/reels-section';
import type { Prisma } from '@/generated/prisma/client';
import { homepageProductsJsonLd } from '@/lib/structured-data';
import { jsonLd } from '@/lib/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = { alternates: { canonical: '/' } };

export const dynamic = 'force-dynamic';

function productFilter(section: { key: string; productSlugs: unknown }): Prisma.ProductWhereInput {
  if (Array.isArray(section.productSlugs) && section.productSlugs.length) return { slug: { in: section.productSlugs as string[] }, category: { active: true } };
  if (section.key === 'featured' || section.key === 'best-sellers') return { featured: true, category: { active: true } };
  if (section.key === 'new-arrivals') return { isNew: true, category: { active: true } };
  if (section.key === 'offers' || section.key === 'special-offers') return { OR: [{ compareAtPrice: { not: null } }, { compareAtPriceUsdCents: { not: null } }], category: { active: true } };
  return { category: { slug: section.key, active: true } };
}

export default async function Home() {
  const [sections, categories, settings, mediaProducts, storeReels, customerReviews] = await Promise.all([
    db.siteSection.findMany({ where: { visible: true }, orderBy: { sortOrder: 'asc' } }),
    db.category.findMany({ where: { active: true }, orderBy: { name: 'asc' } }),
    db.storeSettings.findUnique({ where: { id: 'store' } }),
    db.product.findMany({ where: { active: true, category: { active: true } }, include: { category: true, variants: true }, orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }], take: 12 }),
    db.storeReel.findMany({ where: { active: true }, include: { product: { select: { slug: true, active: true } } }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }] }),
    db.review.findMany({ where: { approved: true, customerConsent: true }, orderBy: { createdAt: 'desc' }, take: 6, select: { id: true, author: true, rating: true, body: true, source: true, verifiedPurchase: true, screenshotConsent: true, screenshotUrl: true } }),
  ]);
  const hero = sections.find(section => section.key === 'hero');
  const productSections = sections.filter(section => section.key !== 'hero');
  const orderedCategories = kidsCollectionLast(categories);
  const configuredSectionKeys = new Set(productSections.map(section => section.key));
  const reservedSectionKeys = new Set(['new-arrivals', 'best-sellers', 'offers', 'special-offers']);
  const categorySections = orderedCategories
    .filter(category => !configuredSectionKeys.has(category.slug) && !reservedSectionKeys.has(category.slug))
    .map(category => ({
      id: `category-${category.id}`,
      key: category.slug,
      title: category.name,
      subtitle: category.description,
      buttonUrl: `/collections/${category.slug}`,
      buttonLabel: `Shop ${category.name}`,
      productSlugs: null,
    }));
  const homepageProductSections = [...productSections, ...categorySections];
  const results = await Promise.all(homepageProductSections.map(section => db.product.findMany({
    where: { active: true, ...productFilter(section) },
    include: { category: true, variants: true },
    orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }],
    take: 12,
  })));
  const visibleProductSections = homepageProductSections.flatMap((section, index) => results[index].length ? [{ section, products: results[index] }] : []);
  const media = mediaProducts.map(product => ({
    slug: product.slug,
    name: product.name,
    category: product.category?.name || 'AS Collection',
    image: getProductImages(product)[0] || '',
  })).filter(item => item.image);
  const reels = storeReels.map(reel => ({ id: reel.id, slug: reel.product?.active ? reel.product.slug : undefined, name: reel.title, video: reel.mediaUrl }));
  const deliveryFee = settings?.deliveryFee ?? 250;
  const freeDeliveryThreshold = settings?.freeDeliveryThreshold ?? 10000;
  const wholesaleMinimum = settings?.wholesaleMinimum ?? 50;
  const displayCurrency = settings?.displayCurrency === 'USD' ? 'USD' : 'PKR';
  const usdToPkrRate = Number(settings?.usdToPkrRate) || 280;

  const homeProducts = [...new Map(results.flat().map(product => [product.id, product])).values()].slice(0, 12);

  return <main>
    {homeProducts.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(homepageProductsJsonLd(homeProducts)) }} />}
    <section className="hero hero-storefront">
      <div className="hero-layout">
        <div className="hero-copy">
          <span className="eyebrow">CRAFTED FOR THE MOMENT</span>
          <h1>{hero?.title || 'A softer kind of statement.'}</h1>
          <p>{hero?.subtitle || 'Modern Pakistani silhouettes, made to be treasured.'}</p>
          <div className="hero-store-details">
            <span>Thoughtful Pakistani fashion, designed for everyday wear.</span>
            <span>Standard delivery {money(deliveryFee, displayCurrency, usdToPkrRate, settings?.deliveryFeeUsdCents)}{freeDeliveryThreshold > 0 ? ` · Free on retail orders over ${money(freeDeliveryThreshold, displayCurrency, usdToPkrRate, settings?.freeDeliveryThresholdUsdCents)}` : ''}</span>
            <Link href="#about">About AS Collection ↓</Link>
          </div>
          <Link className="button gold" href={hero?.buttonUrl || '/collections/new-arrivals'}>{hero?.buttonLabel || 'Explore the collection'}</Link>
          <nav className="hero-order-links" aria-label="Choose retail or wholesale shopping">
            <Link href="/shop">Shop all retail</Link>
            <Link href="/wholesale">Wholesale · {wholesaleMinimum}+ pieces</Link>
          </nav>
          <div className="hero-note">AS COLLECTION <i>—</i> PAKISTAN</div>
        </div>
        <HeroStorefrontVisual />
      </div>
    </section>

    <section className="section">
      <header className="homepage-category-heading"><span className="eyebrow">EXPLORE</span><h2>Shop by Category</h2><Link className="homepage-category-view-all" href="/shop">VIEW ALL <span aria-hidden="true">→</span></Link></header>
      <div className="homepage-category-grid">{orderedCategories.map((category, index) => <Link key={category.id} className={`homepage-category-card${index === Math.min(2, orderedCategories.length - 1) ? ' is-featured' : ''}`} href={`/collections/${category.slug}`} aria-label={`Shop ${category.name}`}>
        <div className="homepage-category-image">{category.imageUrl ? <Image src={category.imageUrl} alt="" fill sizes="(max-width: 760px) 50vw, 70vw" unoptimized /> : <div className="homepage-category-placeholder"><span>AS Collection</span></div>}<span className="homepage-category-overlay" /></div>
        <div className="homepage-category-copy"><span className="homepage-category-kicker">COLLECTIONS</span><h3>{category.name}</h3><b>SHOP NOW <span aria-hidden="true">↗</span></b></div>
      </Link>)}</div>
      {!categories.length && <p className="muted">Collections are being prepared. Please check back soon.</p>}
    </section>

    {visibleProductSections.map(({ section, products }) => <section className="section" key={section.id}>
      <div className="section-heading"><div><span className="eyebrow">AS COLLECTION</span><h2>{section.title}</h2></div><Link className="text-link" href={section.buttonUrl || `/collections/${section.key}`}>{section.buttonLabel || 'View all'} ↗</Link></div>
      {section.subtitle && <p className="section-intro">{section.subtitle}</p>}
      <HomeProductCarousel products={products} />
    </section>)}

    <section className="brand-story" id="about"><span className="eyebrow">A NOTE FROM {settings?.storeName || 'AS COLLECTION'}</span><h2>Tradition, with room to be yourself.</h2><p>Thoughtful fits. Beautiful details. Pieces that feel like you.</p><p>Made for Pakistan, with delivery and order support from our team.</p></section>
    <CustomerReviews reviews={customerReviews} />
    <ReelsSection items={[...reels, ...media.map(item => ({ ...item, id: item.slug }))].slice(0, 12)} />
  </main>;
}

