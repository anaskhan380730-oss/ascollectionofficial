import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { isAdmin } from '@/lib/auth';
import { readJson } from '@/lib/customer-auth';
import { cancelOrderInTx, OrderStateError, reopenOrderInTx } from '@/lib/order-cancel';
import { expirePendingBankTransfers } from '@/lib/bank-transfer';

export async function GET() {
  if (!await isAdmin()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    await expirePendingBankTransfers();
    const orders = await db.order.findMany({ include: { items: { include: { product: { select: { sku: true, slug: true, images: true } } } }, cancellation: true, paymentProof: { select: { id: true, transactionReference: true, mimeType: true, fileName: true, status: true, submittedAt: true, reviewedAt: true, reviewNote: true } } }, orderBy: { createdAt: 'desc' }, take: 100 });
    return NextResponse.json(orders);
  } catch (error) {
    console.error('Admin orders load failed:', error);
    return NextResponse.json({ error: 'Orders could not load. Check the database connection and apply the project migrations.' }, { status: 500 });
  }
}

const schema = z.object({
  id: z.string(),
  status: z.enum(['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED']),
  paymentStatus: z.enum(['UNPAID', 'PARTIALLY_PAID', 'PAID', 'FAILED', 'REFUNDED']).optional(),
  paidCurrency: z.enum(['PKR', 'USD']).optional(),
  stitchingStatus: z.enum(['NOT_REQUIRED', 'NEEDS_REVIEW', 'APPROVED', 'IN_PRODUCTION', 'COMPLETE']),
  stitchingNotes: z.string().max(2000).optional(),
  cancellationReason: z.string().trim().max(1000).optional(),
});

export async function PATCH(req: Request) {
  if (!await isAdmin()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { id, status, cancellationReason, ...data } = parsed.data;
  try {
    return await db.$transaction(async tx => {
      const current = await tx.order.findUnique({ where: { id } });
      if (!current) throw new OrderStateError('Order not found.');
      const wholesaleBalanceCollected = current.orderType === 'WHOLESALE' && current.paymentStatus === 'PARTIALLY_PAID' && data.paymentStatus === 'PAID' && status === 'DELIVERED';
      if (current.paymentMethod === 'BANK_TRANSFER' && data.paymentStatus !== undefined && data.paymentStatus !== current.paymentStatus && ['PAID', 'PARTIALLY_PAID'].includes(data.paymentStatus) && !wholesaleBalanceCollected) {
        throw new OrderStateError('Bank transfers can only be marked paid after an admin approves the submitted payment proof.');
      }
      if (current.paymentMethod === 'BANK_TRANSFER' && current.paymentStatus === 'UNPAID' && ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'].includes(status)) {
        throw new OrderStateError('Verify the bank transfer in the order proof panel before confirming this order.');
      }
      if (current.status !== 'CANCELLED' && status === 'CANCELLED') {
        if (!cancellationReason || cancellationReason.length < 3) throw new OrderStateError('Enter a cancellation reason (at least 3 characters).');
        await cancelOrderInTx(tx, id, { reason: cancellationReason, canceledBy: 'ADMIN' });
      } else if (current.status === 'CANCELLED' && status !== 'CANCELLED') {
        await reopenOrderInTx(tx, id, status);
      }
      const paymentCurrency = data.paidCurrency ?? current.paidCurrency ?? 'PKR';
      const shouldRecordPaid = data.paymentStatus === 'PAID' || (current.paymentStatus === 'PAID' && data.paidCurrency !== undefined);
      const paidFields = shouldRecordPaid
        ? { paidCurrency: paymentCurrency, paidAmountMinor: paymentCurrency === 'USD' ? Math.round(current.total / (Number(current.orderCurrencyRate) || 280) * 100) : current.total }
        : data.paymentStatus === 'PARTIALLY_PAID' ? { paidCurrency: 'PKR', paidAmountMinor: current.advanceAmount ?? current.paidAmountMinor ?? Math.round(current.total * 0.4) }
        : data.paidCurrency ? { paidCurrency: data.paidCurrency } : {};
      const order = await tx.order.update({ where: { id }, data: { ...data, status, ...paidFields }, include: { items: { include: { product: { select: { sku: true, slug: true, images: true } } } }, cancellation: true, paymentProof: { select: { id: true, transactionReference: true, mimeType: true, fileName: true, status: true, submittedAt: true, reviewedAt: true, reviewNote: true } } } });
      return NextResponse.json(order);
    });
  } catch (error) {
    if (error instanceof OrderStateError) return NextResponse.json({ error: error.message }, { status: 409 });
    console.error('Admin order update failed:', error);
    return NextResponse.json({ error: 'Order update failed. Please try again.' }, { status: 500 });
  }
}

const deleteSchema = z.object({ id: z.string().min(1).max(191) });

export async function DELETE(req: Request) {
  if (!await isAdmin()) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const parsed = deleteSchema.safeParse(await readJson(req));
  if (!parsed.success) return NextResponse.json({ error: 'Choose a valid order to delete.' }, { status: 400 });

  try {
    const result = await db.order.deleteMany({ where: { id: parsed.data.id } });
    if (!result.count) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error('Admin test order delete failed:', error);
    return NextResponse.json({ error: 'Order could not be deleted. Please try again.' }, { status: 500 });
  }
}
