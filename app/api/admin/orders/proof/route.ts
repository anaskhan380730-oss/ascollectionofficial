import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { isAdmin } from '@/lib/auth';
import { expirePendingBankTransfers } from '@/lib/bank-transfer';
import { OrderStateError } from '@/lib/order-cancel';
import { notifyVerifiedBankTransfer } from '@/lib/notifications';

export async function GET(request: Request) {
  if (!await isAdmin()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const orderId = new URL(request.url).searchParams.get('orderId') || '';
  const proof = await db.bankTransferProof.findUnique({ where: { orderId }, select: { mimeType: true, fileBytes: true, fileName: true } });
  if (!proof) return NextResponse.json({ error: 'Payment screenshot not found.' }, { status: 404 });
  return new Response(Buffer.from(proof.fileBytes), { headers: { 'Content-Type': proof.mimeType, 'Content-Disposition': 'inline; filename="payment-proof"', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
}

const schema = z.object({ orderId: z.string().min(1), action: z.enum(['APPROVE', 'REJECT']), note: z.string().trim().max(1000).optional(), verifiedAmount: z.number().int().positive().optional(), verifiedAccount: z.string().trim().min(6).max(64).optional() });

function normalizeAccount(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export async function POST(request: Request) {
  if (!await isAdmin()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Choose an order and an approval action.' }, { status: 400 });
  const { orderId, action, note, verifiedAmount, verifiedAccount } = parsed.data;
  try {
    await db.$transaction(async tx => {
      const order = await tx.order.findUnique({ where: { id: orderId }, include: { paymentProof: true } });
      if (!order || order.paymentMethod !== 'BANK_TRANSFER' || !order.paymentProof) throw new OrderStateError('No bank transfer proof is waiting for this order.');
      if (order.status !== 'PENDING' || !order.paymentExpiresAt || order.paymentExpiresAt <= new Date()) throw new OrderStateError('This order has expired or is no longer awaiting transfer review.');
      if (order.paymentProof.status !== 'SUBMITTED') throw new OrderStateError('This screenshot has already been reviewed.');
      if (action === 'APPROVE') {
        const paidAmount = order.advanceAmount || order.total;
        if (!order.bankIbanSnapshot || !verifiedAccount || normalizeAccount(verifiedAccount) !== normalizeAccount(order.bankIbanSnapshot)) {
          throw new OrderStateError('The account number from the slip must exactly match the store account shown on this order.');
        }
        if (verifiedAmount !== paidAmount) {
          throw new OrderStateError(`The amount from the slip must exactly match PKR ${paidAmount}.`);
        }
        await tx.order.update({ where: { id: order.id }, data: { status: 'CONFIRMED', paymentStatus: order.orderType === 'WHOLESALE' ? 'PARTIALLY_PAID' : 'PAID', paidCurrency: 'PKR', paidAmountMinor: paidAmount } });
        await tx.bankTransferProof.update({ where: { id: order.paymentProof.id }, data: { status: 'APPROVED', reviewedAt: new Date(), reviewNote: note || null } });
      } else {
        await tx.bankTransferProof.update({ where: { id: order.paymentProof.id }, data: { status: 'REJECTED', reviewedAt: new Date(), reviewNote: note || 'Please contact the store to resolve this payment proof.' } });
      }
    });
    if (action === 'APPROVE') await notifyVerifiedBankTransfer(orderId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof OrderStateError) {
      await expirePendingBankTransfers();
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error('Bank transfer proof review failed:', error);
    return NextResponse.json({ error: 'Could not update payment proof.' }, { status: 500 });
  }
}
