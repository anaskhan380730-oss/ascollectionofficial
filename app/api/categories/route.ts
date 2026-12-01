import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { kidsCollectionLast } from '@/lib/category-order';

export const dynamic = 'force-dynamic';

export async function GET() {
  const categories = await db.category.findMany({
    where: { active: true },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, slug: true },
  });
  return NextResponse.json(kidsCollectionLast(categories), { headers: { 'Cache-Control': 'no-store' } });
}
