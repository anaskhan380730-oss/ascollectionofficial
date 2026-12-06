import { db } from '@/lib/db';
import { absoluteUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function GET() {
  let productLines: string[] = [];
  let categoryLines: string[] = [];
  try {
    const [products, categories] = await Promise.all([
      db.product.findMany({ where: { active: true, category: { active: true } }, include: { category: { select: { name: true } } }, orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }], take: 12 }),
      db.category.findMany({ where: { active: true }, orderBy: { name: 'asc' }, select: { name: true, slug: true } }),
    ]);
    productLines = products.map(product => `- [${product.name}](${absoluteUrl(`/product/${product.slug}`)}) — PKR ${product.price}${product.category ? ` · ${product.category.name}` : ''}`);
    categoryLines = categories.map(category => `- [${category.name}](${absoluteUrl(`/collections/${category.slug}`)})`);
  } catch {
    // Keep the public Markdown page useful when the catalog database is temporarily unavailable.
  }

  const body = `# AS Collection\n\nPakistani women's fashion, including trousers and seasonal clothing. Retail and wholesale shopping are available through the website.\n\n## Shop\n- [All products](${absoluteUrl('/shop')})\n- [Wholesale](${absoluteUrl('/wholesale')})\n${categoryLines.length ? `\n## Active collections\n${categoryLines.join('\n')}\n` : ''}${productLines.length ? `\n## Featured products\n${productLines.join('\n')}\n` : ''}\n## Information\n- [About](${absoluteUrl('/about')})\n- [Contact](${absoluteUrl('/contact')})\n- [Trousers size chart](${absoluteUrl('/size-chart')})\n- [Palazzo and Flapper size chart](${absoluteUrl('/size-chart/palazzo')})\n- [Shipping](${absoluteUrl('/policies/shipping')})\n- [Returns](${absoluteUrl('/policies/returns')})\n\nContact: [ascollection221@gmail.com](mailto:ascollection221@gmail.com) · [+92 312 1205506](tel:+923121205506)\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/markdown; charset=utf-8', Vary: 'Accept', 'Cache-Control': 'public, max-age=300' } });
}
