import { createHash, randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { isAdmin } from '@/lib/auth';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (!await isAdmin()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (Number(request.headers.get('content-length') || 0) > 5_500_000) {
    return NextResponse.json({ error: 'Image exceeds the 5 MB limit.' }, { status: 413 });
  }

  let form: FormData;
  try { form = await request.formData(); }
  catch { return NextResponse.json({ error: 'Invalid upload.' }, { status: 400 }); }
  const categoryId = String(form.get('categoryId') || '');
  const file = form.get('file');
  if (!categoryId || !(file instanceof File)) return NextResponse.json({ error: 'Choose a category and image.' }, { status: 400 });
  if (file.size < 1 || file.size > 5 * 1024 * 1024) return NextResponse.json({ error: 'Image must be 5 MB or smaller.' }, { status: 413 });

  const extensions: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
  const extension = extensions[file.type];
  if (!extension) return NextResponse.json({ error: 'Upload a JPEG, PNG, or WebP image.' }, { status: 400 });
  const bytes = Buffer.from(await file.arrayBuffer());
  const valid = extension === 'jpg'
    ? bytes[0] === 0xff && bytes[1] === 0xd8
    : extension === 'png'
      ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP';
  if (!valid) return NextResponse.json({ error: 'File content does not match its image type.' }, { status: 400 });
  if (!await db.category.findUnique({ where: { id: categoryId }, select: { id: true } })) {
    return NextResponse.json({ error: 'Category not found.' }, { status: 404 });
  }

  let imageUrl: string;
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const key = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (cloud && key && secret) {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const folder = 'as-collection/categories';
    const signature = createHash('sha1').update(`folder=${folder}&timestamp=${timestamp}${secret}`).digest('hex');
    const data = new FormData();
    data.set('file', new Blob([bytes], { type: file.type }), file.name);
    data.set('api_key', key);
    data.set('timestamp', timestamp);
    data.set('folder', folder);
    data.set('signature', signature);
    let response: Response;
    try { response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/image/upload`, { method: 'POST', body: data }); }
    catch { return NextResponse.json({ error: 'Could not reach Cloudinary to upload the category image.' }, { status: 502 }); }
    const result = await response.json().catch(() => null);
    if (!response.ok || typeof result?.secure_url !== 'string') return NextResponse.json({ error: 'Image provider rejected the upload.' }, { status: 502 });
    imageUrl = result.secure_url;
  } else {
    if (process.env.NODE_ENV === 'production') return NextResponse.json({ error: 'Configure Cloudinary before uploading category images in production.' }, { status: 503 });
    const filename = `${randomUUID()}.${extension}`;
    const directory = path.join(process.cwd(), 'public', 'uploads', 'categories');
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, filename), bytes, { flag: 'wx' });
    imageUrl = `/uploads/categories/${filename}`;
  }

  try {
    const category = await db.category.update({ where: { id: categoryId }, data: { imageUrl } });
    return NextResponse.json({ category, imageUrl }, { status: 201 });
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2022') {
      return NextResponse.json({ error: 'The category image database migration is not applied yet. Apply the pending category image migration, then retry.' }, { status: 503 });
    }
    throw error;
  }
}
