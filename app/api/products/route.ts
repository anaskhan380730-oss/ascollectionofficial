import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
export const dynamic = 'force-dynamic';
export async function GET(req: Request) {
  const url = new URL(req.url); const q = url.searchParams.get('q')?.trim(); const category = url.searchParams.get('category');
  const products = await db.product.findMany({ where: { active:true, ...(category ? {category:{slug:category}} : {}), ...(q ? {OR:[{name:{contains:q}},{description:{contains:q}},{sku:{contains:q}},{category:{name:{contains:q}}}]} : {}) }, include:{category:true,variants:true}, orderBy:[{featured:'desc'},{createdAt:'desc'}] });
  return NextResponse.json(products);
}
