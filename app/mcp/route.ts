import { db } from '@/lib/db';
import { absoluteUrl, siteOrigin } from '@/lib/seo';
import { getProductImages } from '@/lib/product-images';

export const dynamic = 'force-dynamic';

type JsonRpcRequest = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };
type ProductRecord = {
  name: string; slug: string; sku: string; description: string; price: number; images: unknown;
  category: { name: string; slug: string };
  variants: Array<{ active: boolean; stock: number; color: string | null; size: string | null }>;
};

const toolList = [
  { name: 'list_products', title: 'List products', description: 'List active products with public prices in PKR, availability, and product links.', inputSchema: { type: 'object', properties: { query: { type: 'string' }, categorySlug: { type: 'string' }, limit: { type: 'integer', minimum: 1, maximum: 20 } }, additionalProperties: false } },
  { name: 'get_product', title: 'Get product details', description: 'Get one active product by slug.', inputSchema: { type: 'object', properties: { slug: { type: 'string' } }, required: ['slug'], additionalProperties: false } },
  { name: 'list_categories', title: 'List active collections', description: 'List active public collections.', inputSchema: { type: 'object', additionalProperties: false } },
];

function productSummary(product: ProductRecord) {
  const activeVariants = product.variants.filter(variant => variant.active);
  return {
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    description: product.description.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(),
    price: product.price,
    currency: 'PKR',
    availability: activeVariants.some(variant => variant.stock > 0) ? 'in_stock' : 'out_of_stock',
    category: product.category.name,
    categorySlug: product.category.slug,
    sizes: [...new Set(activeVariants.map(variant => variant.size).filter((size): size is string => Boolean(size)))],
    colors: [...new Set(activeVariants.map(variant => variant.color).filter((color): color is string => Boolean(color)))],
    images: getProductImages(product).map(absoluteUrl),
    url: absoluteUrl(`/product/${product.slug}`),
  };
}

function json(response: unknown, status = 200) {
  return Response.json(response, { status, headers: {
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': siteOrigin(),
    'Vary': 'Origin',
  } });
}

function rpcError(id: string | number | null | undefined, code: number, message: string) {
  return json({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
}

async function callTool(name: string, args: Record<string, unknown>) {
  if (name === 'list_categories') {
    const categories = await db.category.findMany({ where: { active: true }, orderBy: { name: 'asc' }, select: { name: true, slug: true, description: true } });
    return categories.map(category => ({ ...category, url: absoluteUrl(`/collections/${category.slug}`) }));
  }

  if (name === 'get_product') {
    const slug = typeof args.slug === 'string' ? args.slug.trim().slice(0, 160) : '';
    if (!slug) throw new TypeError('Provide a product slug.');
    const product = await db.product.findFirst({ where: { slug, active: true, category: { active: true } }, include: { category: { select: { name: true, slug: true } }, variants: { select: { active: true, stock: true, color: true, size: true } } } });
    return product ? productSummary(product) : { error: 'Product not found.' };
  }

  if (name === 'list_products') {
    const query = typeof args.query === 'string' ? args.query.trim().slice(0, 100) : '';
    const categorySlug = typeof args.categorySlug === 'string' ? args.categorySlug.trim().slice(0, 160) : '';
    const limit = typeof args.limit === 'number' && Number.isFinite(args.limit) ? Math.max(1, Math.min(20, Math.floor(args.limit))) : 10;
    const products = await db.product.findMany({
      where: {
        active: true,
        category: { active: true, ...(categorySlug ? { slug: categorySlug } : {}) },
        ...(query ? { OR: [{ name: { contains: query } }, { description: { contains: query } }, { category: { name: { contains: query } } }] } : {}),
      },
      include: { category: { select: { name: true, slug: true } }, variants: { select: { active: true, stock: true, color: true, size: true } } },
      orderBy: [{ featured: 'desc' }, { createdAt: 'desc' }],
      take: limit,
    });
    return products.map(productSummary);
  }

  throw new RangeError('Unknown tool.');
}

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  if (origin) {
    try {
      if (new URL(origin).origin !== siteOrigin()) return rpcError(null, -32000, 'Origin not allowed.');
    } catch {
      return rpcError(null, -32000, 'Origin not allowed.');
    }
  }

  let body: JsonRpcRequest;
  try {
    body = await request.json() as JsonRpcRequest;
  } catch {
    return rpcError(null, -32700, 'Parse error.');
  }
  if (body.jsonrpc !== '2.0' || typeof body.method !== 'string') return rpcError(body.id, -32600, 'Invalid Request.');

  if (body.method === 'notifications/initialized' || body.method.startsWith('notifications/')) return new Response(null, { status: 202 });
  if (body.id === undefined) return rpcError(null, -32600, 'Requests must include an id.');

  if (body.method === 'initialize') {
    const requestedVersion = body.params?.protocolVersion;
    const supported = ['2025-06-18', '2025-03-26', '2024-11-05'];
    const protocolVersion = typeof requestedVersion === 'string' && supported.includes(requestedVersion) ? requestedVersion : '2025-06-18';
    return json({ jsonrpc: '2.0', id: body.id, result: { protocolVersion, capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'as-collection-store', title: 'AS Collection Store', version: '1.0.0' }, instructions: 'Read-only public catalog tools. Prices are in PKR.' } });
  }
  if (body.method === 'ping') return json({ jsonrpc: '2.0', id: body.id, result: {} });
  if (body.method === 'tools/list') return json({ jsonrpc: '2.0', id: body.id, result: { tools: toolList } });
  if (body.method === 'tools/call') {
    const name = body.params?.name;
    const args = body.params?.arguments;
    if (typeof name !== 'string' || !['list_products', 'get_product', 'list_categories'].includes(name) || (args !== undefined && (args === null || typeof args !== 'object' || Array.isArray(args)))) {
      return rpcError(body.id, -32602, 'Invalid tool name or arguments.');
    }
    try {
      const result = await callTool(name, (args || {}) as Record<string, unknown>);
      return json({ jsonrpc: '2.0', id: body.id, result: { content: [{ type: 'text', text: JSON.stringify(result) }], isError: false } });
    } catch (error) {
      return json({ jsonrpc: '2.0', id: body.id, result: { content: [{ type: 'text', text: error instanceof Error ? error.message : 'Tool failed.' }], isError: true } });
    }
  }
  return rpcError(body.id, -32601, 'Method not found.');
}

export function GET() {
  return new Response(null, { status: 405, headers: { Allow: 'POST, OPTIONS' } });
}

export function OPTIONS(request: Request) {
  const origin = request.headers.get('origin');
  if (origin && origin !== siteOrigin()) return new Response(null, { status: 403 });
  return new Response(null, { status: 204, headers: {
    Allow: 'POST, OPTIONS',
    'Access-Control-Allow-Origin': siteOrigin(),
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Accept, MCP-Protocol-Version',
    Vary: 'Origin',
  } });
}
