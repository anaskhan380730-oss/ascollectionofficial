import { createHash } from 'node:crypto';
import { db } from '@/lib/db';
import { cancelOrderInTx, OrderStateError } from '@/lib/order-cancel';

export function hashProofToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export async function expirePendingBankTransfers(now = new Date()) {
  const due = await db.order.findMany({
    where: { paymentMethod: 'BANK_TRANSFER', status: 'PENDING', paymentExpiresAt: { lte: now } },
    select: { id: true }, orderBy: { paymentExpiresAt: 'asc' }, take: 100,
  });
  let expired = 0;
  for (const { id } of due) {
    try {
      const didExpire = await db.$transaction(async tx => {
        await cancelOrderInTx(tx, id, { reason: 'Bank transfer order was not confirmed within 36 hours.', canceledBy: 'SYSTEM', allowedStatuses: ['PENDING'] });
        await tx.bankTransferProof.updateMany({ where: { orderId: id, status: { in: ['SUBMITTED', 'REJECTED'] } }, data: { status: 'EXPIRED', reviewNote: 'Order expired after 36 hours before payment verification.' } });
        return true;
      });
      if (didExpire) expired++;
    } catch (error) {
      if (!(error instanceof OrderStateError)) throw error;
    }
  }
  return { expired };
}
