import type { Metadata } from 'next';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { db } from '@/lib/db';
import { ProductCard } from '@/components/product-card';
import { colorHex, colorName } from '@/lib/colors';
import { kidsCollectionLast } from '@/lib/category-order';
import type { CSSProperties } from 'react';
import type { Prisma } from '@/generated/prisma/client';

export const metadata: Metadata = {
  title: 'Shop All | AS Collection',
  description: 'Browse all AS Collection clothing, then filter by category, colour, and price.',
  alternates: { canonical: '/shop' },
};

export const dynamic = 'force-dynamic';

type ShopSearch = { q?: string; category?: string; minPrice?: string; maxPrice?: string; color?: string; available?: string; sort?: string; page?: string };

function priceValue(value?: string) {
  if (!value?.trim()) return undefined;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 10_000_000 ? parsed : undefined;
}

function pageHref(search: ShopSearch, page: number) {
  const params = new URLSearchParams();
  for (const key of ['q', 'category', 'minPrice', 'maxPrice', 'color', 'available', 'sort'] as const) {
    if (search[key]) params.set(key, search[key]!);
  }
  params.set('page', String(page));
  return `/shop?${params.toString()}`;
}

export default async function ShopPage({ searchParams }: { searchParams: Promise<ShopSearch> }) {
  const search = await searchParams;
  const requestedPage = Math.max(1, Number(search.page) || 1);
  const pageSize = 24;
  const parsedMin = priceValue(search.minPrice);
  const parsedMax = priceValue(search.maxPrice);
  const minPrice = parsedMin !== undefined && parsedMax !== undefined && parsedMin > parsedMax ? parsedMax : parsedMin;
  const maxPrice = parsedMin !== undefined && parsedMax !== undefined && parsedMin > parsedMax ? parsedMin : parsedMax;
  const where: Prisma.ProductWhereInput = {
    active: true,
    category: { active: true },
    ...(search.category ? { categoryId: search.category } : {}),
    ...(minPrice !== undefined || maxPrice !== undefined ? { price: {
      ...(minPrice !== undefined ? { gte: minPrice } : {}),
      ...(maxPrice !== undefined ? { lte: maxPrice } : {}),
    } } : {}),
    ...(search.q?.trim() ? { OR: [
      { name: { contains: search.q.trim() } },
      { description: { contains: search.q.trim() } },
      { sku: { contains: search.q.trim() } },
      { category: { name: { contains: search.q.trim() } } },
    ] } : {}),
    ...(search.color || search.available === '1' ? { variants: { some: {
      ...(search.color ? { color: search.color } : {}),
      ...(search.available === '1' ? { stock: { gt: 0 } } : {}),
      active: true,
    } } } : {}),
  };
  const orderBy: Prisma.ProductOrderByWithRelationInput = search.sort === 'price-low'
    ? { price: 'asc' }
    : search.sort === 'price-high'
      ? { price: 'desc' }
      : search.sort === 'featured'
        ? { featured: 'desc', createdAt: 'desc' }
        : { createdAt: 'desc' };

  const [total, categories, allProducts] = await Promise.all([
    db.product.count({ where }),
    db.category.findMany({ where: { active: true }, orderBy: { name: 'asc' }, select: { id: true, name: true, slug: true } }),
    db.product.findMany({ where: { active: true, category: { active: true } }, select: { colors: true }, take: 500 }),
  ]);
  const orderedCategories = kidsCollectionLast(categories);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(requestedPage, pages);
  const products = await db.product.findMany({ where, include: { category: true, variants: true }, orderBy, skip: (page - 1) * pageSize, take: pageSize });
  const colors = [...new Set(allProducts.flatMap(product => Array.isArray(product.colors) ? product.colors.filter((value): value is string => typeof value === 'string') : []))].sort((a, b) => colorName(a).localeCompare(colorName(b)));

  return <main className="page-wrap shop-page">
    <header className="shop-heading">
      <span className="eyebrow">AS COLLECTION · THE EDIT</span>
      <h1>Shop all</h1>
      <p>Explore thoughtful Pakistani styles, all in one place.</p>
    </header>
    <form method="get" className="shop-layout">
      <aside className="shop-sidebar">
        <div className="shop-filter-title"><strong>Filters</strong><Link href="/shop">Clear all</Link></div>
        <label className="field-label shop-search"><span>Search</span><span className="shop-search-control"><Search size={15}/><input name="q" placeholder="Search pieces" defaultValue={search.q}/></span></label>
        <fieldset className="shop-filter-group"><legend>Category</legend><label><input type="radio" name="category" value="" defaultChecked={!search.category}/> All products</label>{orderedCategories.map(category => <label key={category.id}><input type="radio" name="category" value={category.id} defaultChecked={search.category === category.id}/> {category.name}</label>)}</fieldset>
        {colors.length > 0 && <fieldset className="shop-color-filter"><legend>Colour</legend><div className="shop-filter-colour-grid"><label className={`filter-colour-option${!search.color ? ' selected' : ''}`}><input type="radio" name="color" value="" defaultChecked={!search.color}/><span className="filter-colour-all">All</span></label>{colors.map(color => <label key={color} className={`filter-colour-option${search.color === color ? ' selected' : ''}`} title={colorName(color)}><input type="radio" name="color" value={color} defaultChecked={search.color === color}/><i style={{ '--swatch-color': colorHex(color) } as CSSProperties}/><span>{colorName(color)}</span></label>)}</div></fieldset>}
        <fieldset className="shop-price-group"><legend>Price range <small>PKR</small></legend><div className="shop-price-fields"><label><span>From</span><input name="minPrice" type="number" min="0" max="10000000" step="1" placeholder="0" defaultValue={search.minPrice}/></label><label><span>To</span><input name="maxPrice" type="number" min="0" max="10000000" step="1" placeholder="999" defaultValue={search.maxPrice}/></label></div><small className="shop-price-hint">Set “To” to 999 for products priced up to Rs. 999.</small></fieldset>
        <label className="shop-stock-filter"><input type="checkbox" name="available" value="1" defaultChecked={search.available === '1'}/> In stock only</label>
        <button className="button dark shop-apply">Apply filters</button>
      </aside>
      <section className="shop-results">
        <div className="shop-toolbar"><p><strong>{total}</strong> {total === 1 ? 'piece' : 'pieces'} <span>in the collection</span></p><label>Sort by <select name="sort" defaultValue={search.sort || 'latest'}><option value="latest">Latest</option><option value="featured">Featured</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select></label></div>
        {products.length ? <div className="product-grid">{products.map(product => <ProductCard key={product.id} product={product}/>)}</div> : <div className="empty-state"><h2>No products found</h2><p>Try a wider price range or clear one of the filters.</p><Link className="text-link" href="/shop">Show all products</Link></div>}
        {pages > 1 && <nav className="pagination" aria-label="Shop pages">{page > 1 && <Link href={pageHref(search, page - 1)}>← Previous</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link href={pageHref(search, page + 1)}>Next →</Link>}</nav>}
      </section>
    </form>
  </main>;
}
