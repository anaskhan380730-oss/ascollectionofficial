import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isAdmin } from '@/lib/auth';
import { productSchema } from '@/lib/validators';
import { createHash } from 'node:crypto';
const variantSku=(base:string,color:string|null,size:string|null)=>`${base.slice(0,20)}-${createHash('sha256').update(`${base}|${color||''}|${size||''}`).digest('hex').slice(0,16).toUpperCase()}`;
const slugify=(value:string)=>value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,120);
async function availableSlug(value:string){const base=slugify(value)||'product';let slug=base;for(let suffix=2;await db.product.findUnique({where:{slug},select:{id:true}});suffix++){const ending=`-${suffix}`;slug=`${base.slice(0,120-ending.length).replace(/-+$/,'')}${ending}`;if(suffix>10000)throw new Error('Could not generate a unique product slug.')}return slug}
export async function GET(){if(!await isAdmin())return NextResponse.json({error:'Unauthorized'},{status:401});return NextResponse.json(await db.product.findMany({include:{category:true,variants:true},orderBy:{createdAt:'desc'}}))}
export async function POST(req: Request) {
  if (!await isAdmin()) return NextResponse.json({error:'Unauthorized'}, {status:401});
  let input:unknown;try{input=await req.json()}catch{return NextResponse.json({error:'Invalid product form data.'},{status:400})}const parsed = productSchema.safeParse(input); if (!parsed.success) return NextResponse.json({error:parsed.error.flatten()}, {status:400});
  const p = parsed.data;
  try {
    const slug=await availableSlug(p.slug||p.name);const colors=p.colors.length?p.colors:[null],sizes=p.sizes.length?p.sizes:[null];const variants=p.colors.length||p.sizes.length?colors.flatMap(color=>sizes.map(size=>({color,size,sku:variantSku(p.sku,color,size),stock:p.stock}))):[{color:null,size:null,sku:variantSku(p.sku,null,null),stock:p.stock}];
    const product = await db.product.create({data:{name:p.name,slug,sku:p.sku,description:p.description,price:p.price,compareAtPrice:p.compareAtPrice,priceUsdCents:p.priceUsdCents??null,compareAtPriceUsdCents:p.compareAtPriceUsdCents??null,wholesalePrice:p.wholesalePrice??null,wholesalePriceUsdCents:p.wholesalePriceUsdCents??null,wholesaleMinimum:p.wholesaleMinimum??null,categoryId:p.categoryId,images:p.images,colors:p.colors,sizes:p.sizes,featured:p.featured,isNew:p.isNew,wholesaleEnabled:p.wholesaleEnabled,customMeasurements:p.customMeasurements??null,variants:{create:variants}}});
    return NextResponse.json(product,{status:201});
  } catch { return NextResponse.json({error:'Could not create product. Check that SKU and slug are unique.'},{status:409}); }
}
