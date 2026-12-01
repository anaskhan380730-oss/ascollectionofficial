import type { MetadataRoute } from 'next';
import { db } from '@/lib/db';
import { absoluteUrl } from '@/lib/seo';
import { policyPages } from '@/lib/policy-content';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories] = await Promise.all([
    db.product.findMany({ where: { active: true, category: { active: true } }, select: { slug: true, updatedAt: true } }),
    db.category.findMany({ where: { active: true }, select: { slug: true, updatedAt: true } }),
  ]);

  const now = new Date();
  const staticPaths = [
    { path: '/', priority: 1, changeFrequency: 'daily' as const },
    { path: '/shop', priority: 0.9, changeFrequency: 'daily' as const },
    { path: '/about', priority: 0.5, changeFrequency: 'monthly' as const },
    { path: '/wholesale', priority: 0.7, changeFrequency: 'weekly' as const },
    { path: '/contact', priority: 0.4, changeFrequency: 'monthly' as const },
    { path: '/collections/new-arrivals', priority: 0.8, changeFrequency: 'daily' as const },
    { path: '/collections/best-sellers', priority: 0.8, changeFrequency: 'daily' as const },
    { path: '/collections/offers', priority: 0.8, changeFrequency: 'daily' as const },
    ...Object.keys(policyPages).map(slug => ({ path: `/policies/${slug}`, priority: 0.3, changeFrequency: 'monthly' as const })),
  ];

  return [
    ...staticPaths.map(page => ({
      url: absoluteUrl(page.path),
      lastModified: now,
      changeFrequency: page.changeFrequency,
      priority: page.priority,
    })),
    ...categories.map(category => ({
      url: absoluteUrl(`/collections/${category.slug}`),
      lastModified: category.updatedAt,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
    ...products.map(product => ({
      url: absoluteUrl(`/product/${product.slug}`),
      lastModified: product.updatedAt,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    })),
  ];
}
