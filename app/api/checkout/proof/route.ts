import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { hashProofToken } from '@/lib/bank-transfer';

const types = new Set(['image/jpeg', 'image/png', 'image/webp']);

export async function POST(request: Request) {
  const length = Number(request.headers.get('content-length') || 0);
  if (length > 2_200_000) return NextResponse.json({ error: 'Payment screenshot must be 2 MB or smaller.' }, { status: 413 });
  let form: FormData;
  try { form = await request.formData(); } catch { return NextResponse.json({ error: 'Invalid screenshot upload.' }, { status: 400 }); }
  const orderNumber = String(form.get('orderNumber') || '').trim();
  const token = String(form.get('proofToken') || '');
  const reference = String(form.get('transactionReference') || '').trim();
  const file = form.get('file');
  if (!orderNumber || token.length < 20 || reference.length < 3 || reference.length > 120 || !(file instanceof File)) {
    return NextResponse.json({ error: 'Enter the transfer reference and attach the payment screenshot.' }, { status: 400 });
  }
  if (!types.has(file.type) || file.size < 1 || file.size > 2 * 1024 * 1024) {
    return NextResponse.json({ error: 'Upload a JPEG, PNG, or WebP screenshot up to 2 MB.' }, { status: 400 });
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const valid = file.type === 'image/jpeg' ? bytes[0] === 0xff && bytes[1] === 0xd8
    : file.type === 'image/png' ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    : bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP';
  if (!valid) return NextResponse.json({ error: 'The file content does not match its image type.' }, { status: 400 });

  const order = await db.order.findUnique({ where: { number: orderNumber }, select: { id: true, status: true, paymentMethod: true, paymentExpiresAt: true, proofUploadTokenHash: true } });
  if (!order || order.paymentMethod !== 'BANK_TRANSFER' || order.proofUploadTokenHash !== hashProofToken(token)) return NextResponse.json({ error: 'Order reference or secure upload link is invalid.' }, { status: 404 });
  if (order.status !== 'PENDING' || !order.paymentExpiresAt || order.paymentExpiresAt <= new Date()) return NextResponse.json({ error: 'This order is expired or no longer accepting payment proof.' }, { status: 409 });
  const existing = await db.bankTransferProof.findUnique({ where: { orderId: order.id }, select: { status: true } });
  if (existing && existing.status !== 'REJECTED') return NextResponse.json({ error: 'A payment screenshot has already been submitted for this order.' }, { status: 409 });
  await db.bankTransferProof.upsert({
    where: { orderId: order.id },
    create: { orderId: order.id, transactionReference: reference, mimeType: file.type, fileName: file.name.slice(0, 180), fileBytes: bytes, status: 'SUBMITTED' },
    update: { transactionReference: reference, mimeType: file.type, fileName: file.name.slice(0, 180), fileBytes: bytes, status: 'SUBMITTED', submittedAt: new Date(), reviewedAt: null, reviewNote: null },
  });
  return NextResponse.json({ ok: true, message: 'Screenshot received. Your order is awaiting manual bank verification.' }, { status: 201 });
}
