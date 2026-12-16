import { unstable_cache } from 'next/cache';
import { db } from '@/lib/db';
import type { Prisma } from '@/generated/prisma/client';

const storefrontDataTtlSeconds = 15;

export const getCachedHomepageData = unstable_cache(
  async () => Promise.all([
    db.siteSection.findMany({ where: { visible: true }, orderBy: { sortOrder: 'asc' } }),
    db.category.findMany({ where: { active: true }, orderBy: { name: 'asc' } }),
    db.storeSettings.findUnique({ where: { id: 'store' } }),
    db.product.findMany({ where: { active: true, category: { active: true } }, include: { category: true, variants: true }, orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }], take: 12 }),
    db.storeReel.findMany({ where: { active: true }, include: { product: { select: { slug: true, active: true } } }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }] }),
    db.review.findMany({ where: { approved: true, customerConsent: true }, orderBy: { createdAt: 'desc' }, take: 6, select: { id: true, author: true, rating: true, body: true, source: true, verifiedPurchase: true, screenshotConsent: true, screenshotUrl: true } }),
  ]),
  ['storefront-homepage-data-v1'],
  { revalidate: storefrontDataTtlSeconds, tags: ['storefront'] },
);

export const getCachedHomepageSectionProducts = unstable_cache(
  async (where: Prisma.ProductWhereInput) => db.product.findMany({
    where,
    include: { category: true, variants: true },
    orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }],
    take: 12,
  }),
  ['storefront-homepage-section-products-v1'],
  { revalidate: storefrontDataTtlSeconds, tags: ['storefront'] },
);

export const getCachedShopCategories = unstable_cache(
  async () => db.category.findMany({ where: { active: true }, orderBy: { name: 'asc' }, select: { id: true, name: true, slug: true } }),
  ['storefront-shop-categories-v1'],
  { revalidate: storefrontDataTtlSeconds, tags: ['storefront'] },
);

export const getCachedShopColors = unstable_cache(
  async () => db.product.findMany({ where: { active: true, category: { active: true } }, select: { colors: true }, take: 500 }),
  ['storefront-shop-colors-v1'],
  { revalidate: storefrontDataTtlSeconds, tags: ['storefront'] },
);

export const getCachedShopProducts = unstable_cache(
  async (where: Prisma.ProductWhereInput, orderBy: Prisma.ProductOrderByWithRelationInput, skip: number, take: number) => Promise.all([
    db.product.count({ where }),
    db.product.findMany({ where, include: { category: true, variants: true }, orderBy, skip, take }),
  ]),
  ['storefront-shop-products-v1'],
  { revalidate: storefrontDataTtlSeconds, tags: ['storefront'] },
);
