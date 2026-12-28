import { sendMetaEvent } from '@/lib/meta-capi';
import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { checkoutSchema } from '@/lib/validators';
import { calculatePromotions, type PriceLine } from '@/lib/commerce';
import { priceInPkr, type DisplayCurrency } from '@/lib/money';
import { measurementGroups } from '@/lib/measurements';
import { assertSafepayReady, createSafepayCheckoutUrl, createSafepayTracker, safepayStatus } from '@/lib/payments/safepay';
import { internationalShippingError, isPakistan } from '@/lib/shipping';
import { deliveryAddressError, formatDeliveryAddress } from '@/lib/delivery-address';
import { getStoreSettings } from '@/lib/store-settings';
import { hashProofToken } from '@/lib/bank-transfer';
import type { Order, OrderItem } from '@/generated/prisma/client';

type CheckoutOrder = Order & { items: OrderItem[] };

function toCurrencyMinor(amountPkr: number, currency: DisplayCurrency, exchangeRate: number) {
  return currency === 'USD' ? Math.round(amountPkr / exchangeRate * 100) : amountPkr;
}

function orderMessage(order: CheckoutOrder, number: string, whatsapp: string) {
  const items = order.items.map((item) =>
    `${item.productName} × ${item.quantity} | PKR ${item.unitPrice}/piece${item.color ? ` | ${item.color}` : ''}${item.size ? ` | ${item.size}` : ''}${item.fitting === 'CUSTOM' ? ` | Custom measurements: ${JSON.stringify(item.measurements)}` : ''}`,
  ).join('\n');
  const message = [
    `AS Collection ${order.orderType === 'WHOLESALE' ? 'wholesale' : 'retail'} order ${number}`,
    `Customer: ${order.customerName}`,
    `Phone: ${order.phone}`,
    `Address: ${order.address}, ${order.city}, ${order.country}`,
    '', items, '',
    `Order currency: ${order.orderCurrency} ${order.orderCurrency === 'USD' ? (order.orderCurrencyTotal / 100).toFixed(2) : order.orderCurrencyTotal}`,
    `Discount: PKR ${order.discount}`,
    `Delivery: PKR ${order.shipping}`,
    `Total: PKR ${order.total}`,
    `Payment: ${order.paymentMethod}`,
  ].join('\n');
  return whatsapp
    ? `https://wa.me/${whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`
    : null;
}

function responseForOrder(
  order: CheckoutOrder,
  whatsapp: string,
  status = 200,
  eventId?: string
) {
  return NextResponse.json({
    ok: true,
    orderNumber: order.number,
    eventId,
    total: order.total,
    discount: order.discount,
    shipping: order.shipping,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    whatsappUrl: orderMessage(order, order.number, whatsapp),
  }, { status });
}

function bankTransferResponse(order: CheckoutOrder, token: string, status = 200) {
  return NextResponse.json({ ok: true, orderNumber: order.number, total: order.total, advanceAmount: order.advanceAmount,
    remainingAmount: order.total - (order.advanceAmount || 0), paymentExpiresAt: order.paymentExpiresAt,
    paymentMethod: order.paymentMethod, paymentStatus: order.paymentStatus, proofToken: token,
    bank: { name: order.bankNameSnapshot, accountTitle: order.bankAccountTitleSnapshot, iban: order.bankIbanSnapshot } }, { status });
}

async function releaseUnlinkedCardOrder(orderId: string) {
  await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order || order.paymentMethod !== 'CARD' || order.paymentStatus !== 'UNPAID' || order.providerReference || order.status !== 'PENDING') return;
    for (const item of order.items) {
      if (!item.variantId) continue;
      await tx.variant.update({ where: { id: item.variantId }, data: { stock: { increment: item.quantity } } });
    }
    await tx.order.update({ where: { id: order.id }, data: { status: 'CANCELLED', paymentStatus: 'FAILED' } });
    await tx.canceledOrder.upsert({
      where: { orderId: order.id },
      update: {},
      create: { orderId: order.id, orderNumber: order.number, customerName: order.customerName, email: order.email, phone: order.phone, total: order.total, reason: 'Card payment could not be started.', canceledBy: 'SYSTEM', followUpStatus: 'NO_ACTION' },
    });
  });
}

export async function POST(req: Request) {
  let raw: unknown;
  try { raw = await req.json(); }
  catch { return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 }); }

  const parsed = checkoutSchema.safeParse(raw);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Please review your details and cart.' }, { status: 400 });
  const input = parsed.data;

  const domesticOrder = isPakistan(input.country);
  if (domesticOrder) {
    const problem = deliveryAddressError(input.address, input.city, input.deliveryDetails);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  }
  const hasCustomStitching = input.items.some(item => item.fitting === 'CUSTOM');
  const preflightSettings = await getStoreSettings();
  const currency: DisplayCurrency = input.displayCurrency ?? (preflightSettings.displayCurrency === 'USD' ? 'USD' : 'PKR');
  if (input.paymentMethod === 'COD' && (!domesticOrder || currency === 'USD' || hasCustomStitching)) {
    return NextResponse.json({ error: 'Cash on Delivery is not available for custom-stitching orders, international orders, or USD checkout.' }, { status: 400 });
  }
  if (input.paymentMethod === 'BANK_TRANSFER' && (!input.proofToken || !preflightSettings.bankTransferEnabled)) {
    return NextResponse.json({ error: 'Bank transfer is unavailable. Refresh checkout and try again.' }, { status: 400 });
  }
  const gatewayStatus = safepayStatus();
  if (!domesticOrder && input.paymentMethod === 'CARD' && (!gatewayStatus.cardPaymentsEnabled || gatewayStatus.cardPaymentEnvironment !== 'production')) {
    return NextResponse.json({ error: 'International checkout is unavailable until the live card gateway is approved and configured.' }, { status: 503 });
  }

  const shippingError = internationalShippingError(input.country, preflightSettings);
  if (shippingError) return NextResponse.json({ error: shippingError }, { status: 400 });

  if (input.paymentMethod === 'CARD') {
    try { assertSafepayReady(); }
    catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : 'Card checkout is not configured.' }, { status: 503 }); }
  }

  let createdOrderId: string | null = null;
  try {
    const result = await db.$transaction(async (tx) => {
      const prior = await tx.order.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: { items: true } });
      if (prior) {
        if (prior.paymentMethod !== input.paymentMethod) throw new Error('This checkout request was already used with a different payment method. Refresh the page and try again.');
        return { order: prior, whatsapp: prior.whatsappNumber || '', created: false };
      }

      const settings = await getStoreSettings(tx);
      const currentShippingError = internationalShippingError(input.country, settings);
      if (currentShippingError) throw new Error(currentShippingError);
      if (input.paymentMethod === 'COD' && (!domesticOrder || currency === 'USD' || hasCustomStitching || !settings.codEnabled)) throw new Error('Cash on Delivery is not available for custom-stitching orders, international orders, or USD checkout.');
      if (input.paymentMethod === 'BANK_TRANSFER' && !settings.bankTransferEnabled) throw new Error('Bank transfer is currently unavailable for this order.');
      if (!domesticOrder && input.paymentMethod === 'CARD' && (!gatewayStatus.cardPaymentsEnabled || gatewayStatus.cardPaymentEnvironment !== 'production')) throw new Error('International card payment is unavailable until the live gateway is approved and configured.');
      const wholesaleMinimum = settings.wholesaleMinimum ?? 50;
      const wholesalePrice = settings.wholesalePrice ?? 1000;
      const wholesaleDeliveryFee = settings.wholesaleDeliveryFee ?? 850;
      const orderCurrency: DisplayCurrency = input.displayCurrency ?? (settings.displayCurrency === 'USD' ? 'USD' : 'PKR');
      const exchangeRate = Number(settings.usdToPkrRate) || 280;
      const deliveryFeePkr = domesticOrder
        ? priceInPkr(settings.deliveryFee, orderCurrency, exchangeRate, settings.deliveryFeeUsdCents)
        : priceInPkr(0, 'USD', exchangeRate, settings.internationalDeliveryFeeUsdCents);
      const freeDeliveryThresholdPkr = domesticOrder
        ? priceInPkr(settings.freeDeliveryThreshold, orderCurrency, exchangeRate, settings.freeDeliveryThresholdUsdCents)
        : Number.MAX_SAFE_INTEGER;
      const ids = [...new Set(input.items.map((item) => item.productId))];
       const products = await tx.product.findMany({ where: { id: { in: ids }, active: true, category: { active: true } }, include: { variants: true, category: true } });
      if (products.length !== ids.length) throw new Error('A product is no longer available.');
      if (input.purchaseType === 'WHOLESALE') {
        const unavailable = products.find((product) => !product.wholesaleEnabled);
        if (unavailable) throw new Error(`${unavailable.name} is not currently available for wholesale.`);
        const productQuantities = new Map<string, number>();
        for (const item of input.items) productQuantities.set(item.productId, (productQuantities.get(item.productId) || 0) + item.quantity);
        const shortProduct = products.find((product) => (productQuantities.get(product.id) || 0) < (product.wholesaleMinimum ?? wholesaleMinimum));
        if (shortProduct) {
          const minimum = shortProduct.wholesaleMinimum ?? wholesaleMinimum;
          const quantity = productQuantities.get(shortProduct.id) || 0;
          throw new Error(`${shortProduct.name} requires at least ${minimum} wholesale pieces. Add ${minimum - quantity} more of this product.`);
        }
      }

      const rows = input.items.map((line) => {
        const product = products.find((candidate) => candidate.id === line.productId)!;
        const variant = product.variants.find((candidate) => candidate.active && candidate.id === line.variantId)
          || product.variants.find((candidate) => candidate.active && candidate.color === line.color && candidate.size === line.size);
        if (!variant || variant.stock < line.quantity) throw new Error(`${product.name} is out of stock in the selected option.`);

        const customEnabled = settings.customStitchingEnabled && (product.customMeasurements ?? product.category.customMeasurements);
        if (line.fitting === 'CUSTOM') {
          if (input.purchaseType === 'WHOLESALE') throw new Error('Custom stitching is currently available on retail orders only.');
          if (!customEnabled || !line.measurements) throw new Error(`Custom stitching is unavailable for ${product.name}.`);
          const definitions = measurementGroups(product.category.measurementFields, product.category.slug).flatMap((group) => group.fields);
          if (!definitions.length) throw new Error(`No measurement template is configured for ${product.name}.`);
          for (const field of definitions) {
            const value = line.measurements[field.key];
            if (field.required && (value === undefined || value === '')) throw new Error(`Enter ${field.label} for ${product.name}.`);
            if (value !== undefined && value !== '' && (!Number.isFinite(Number(value)) || Number(value) < field.min || Number(value) > field.max)) {
              throw new Error(`${field.label} for ${product.name} must be between ${field.min} and ${field.max}.`);
            }
          }
          const allowed = new Set([...definitions.map((field) => field.key), 'unit', 'notes']);
          if (Object.keys(line.measurements).some((key) => !allowed.has(key))) throw new Error(`Unexpected measurement field for ${product.name}.`);
          if (!['in', 'cm'].includes(String(line.measurements.unit || ''))) throw new Error(`Select inches or centimeters for ${product.name}.`);
        }
        const unitPrice = input.purchaseType === 'WHOLESALE'
          ? priceInPkr(product.wholesalePrice ?? wholesalePrice, orderCurrency, exchangeRate, product.wholesalePriceUsdCents ?? settings.wholesaleUsdPriceCents)
          : priceInPkr(product.price, orderCurrency, exchangeRate, product.priceUsdCents);
        return { line, product, variant, unitPrice };
      });

      const priceLines: PriceLine[] = rows.map(({ line, product, unitPrice }) => ({
        productId: product.id, categoryId: product.categoryId, unitPrice, quantity: line.quantity,
      }));
      const availablePromotions = input.purchaseType === 'RETAIL'
        ? await tx.promotion.findMany({ where: { active: true, OR: [{ code: null }, { code: input.coupon?.toUpperCase() || '__NO_MATCH__' }] } })
        : [];
      const promotions = domesticOrder ? availablePromotions : availablePromotions.filter(promotion => promotion.type !== 'FREE_SHIPPING');
      const calculated = calculatePromotions(
        priceLines,
        promotions,
        input.coupon,
        deliveryFeePkr,
        freeDeliveryThresholdPkr,
        undefined,
        input.paymentMethod === 'CARD' ? 5 : 0,
      );
      const totals = input.purchaseType === 'WHOLESALE'
        ? { ...calculated, shipping: domesticOrder ? wholesaleDeliveryFee : deliveryFeePkr, total: calculated.subtotal - calculated.discount + (domesticOrder ? wholesaleDeliveryFee : deliveryFeePkr), appliedPromotionIds: [] }
        : calculated;

      const usedPromotions = promotions.filter((promotion) => totals.appliedPromotionIds.includes(promotion.id));
      for (const promotion of usedPromotions) {
        const updated = await tx.promotion.updateMany({
          where: { id: promotion.id, useCount: promotion.useCount, ...(promotion.maxUses === null ? {} : { maxUses: { gte: promotion.useCount + 1 } }) },
          data: { useCount: { increment: 1 } },
        });
        if (!updated.count) throw new Error('That offer has just reached its use limit. Please review your basket.');
      }

      const number = `ASC-${Date.now().toString(36).toUpperCase()}-${input.idempotencyKey.toUpperCase()}`;
      const custom = rows.some((row) => row.line.fitting === 'CUSTOM');
      const order = await tx.order.create({
        data: {
          number,
          idempotencyKey: input.idempotencyKey,
          orderType: input.purchaseType,
          customerName: input.customerName,
          email: input.email.toLowerCase(),
          phone: input.phone,
          address: formatDeliveryAddress(input.address, domesticOrder ? input.deliveryDetails : undefined),
          city: input.city,
          country: input.country.trim(),
          orderCurrency,
          orderCurrencyRate: exchangeRate,
          orderCurrencySubtotal: toCurrencyMinor(totals.subtotal, orderCurrency, exchangeRate),
          orderCurrencyShipping: toCurrencyMinor(totals.shipping, orderCurrency, exchangeRate),
          orderCurrencyDiscount: toCurrencyMinor(totals.discount, orderCurrency, exchangeRate),
          orderCurrencyTotal: toCurrencyMinor(totals.total, orderCurrency, exchangeRate),
          subtotal: totals.subtotal,
          shipping: totals.shipping,
          discount: totals.discount,
          total: totals.total,
          paymentMethod: input.paymentMethod,
          paymentStatus: 'UNPAID',
          ...(input.paymentMethod === 'BANK_TRANSFER' ? {
            advanceAmount: input.purchaseType === 'WHOLESALE' && domesticOrder && orderCurrency === 'PKR' ? Math.round(totals.total * 0.4) : totals.total,
            paymentExpiresAt: new Date(Date.now() + 36 * 60 * 60 * 1000),
            proofUploadTokenHash: hashProofToken(input.proofToken!),
            bankNameSnapshot: settings.bankName,
            bankAccountTitleSnapshot: settings.bankAccountTitle,
            bankIbanSnapshot: settings.bankIban,
          } : {}),
          stitchingStatus: custom ? 'NEEDS_REVIEW' : 'NOT_REQUIRED',
          whatsappNumber: settings.whatsappNumber,
          items: { create: rows.map(({ line, product, variant, unitPrice }, index) => ({
            productId: product.id,
            variantId: variant.id,
            productName: product.name,
            unitPrice,
            quantity: line.quantity,
            lineDiscount: totals.lineDiscounts[index],
            color: line.color,
            size: line.size,
            fitting: line.fitting,
            measurements: line.measurements ?? undefined,
          })) },
        },
        include: { items: true },
      });
      createdOrderId = order.id;

      for (const { line, variant } of rows) {
        const updated = await tx.variant.updateMany({ where: { id: variant.id, stock: { gte: line.quantity } }, data: { stock: { decrement: line.quantity } } });
        if (updated.count !== 1) throw new Error('Stock changed during checkout. Please try again.');
      }
      if (input.sessionKey) {
        await tx.suspect.updateMany({
          where: { sessionKey: input.sessionKey, status: { not: 'CONVERTED' } },
          data: { status: 'CONVERTED', orderId: order.id, convertedAt: new Date() },
        });
      }
      return { order, whatsapp: settings.whatsappNumber, created: true };
    }, { isolationLevel: 'Serializable' });

    if (result.order.paymentMethod === 'COD') {
  const eventId = result.created
    ? `purchase_${result.order.id}`
    : undefined;

  if (eventId) {
    await sendMetaEvent({
      eventName: 'Purchase',
      eventId,
      eventSourceUrl: req.headers.get('referer') || 'https://ascollectionofficial.store/cart',
      actionSource: 'website',
      userData: {
        email: result.order.email,
        phone: result.order.phone,
        firstName: result.order.customerName.split(' ')[0],
        lastName: result.order.customerName.split(' ').slice(1).join(' '),
        city: result.order.city,
        country: 'PK',
        externalId: result.order.id,
        clientIpAddress: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null,
        clientUserAgent: req.headers.get('user-agent'),
      },
      customData: {
        value: result.order.total,
        currency: 'PKR',
        content_type: 'product',
        content_ids: result.order.items.map(item => item.productId),
        num_items: result.order.items.reduce((sum, item) => sum + item.quantity, 0),
      },
    });
  }

  return responseForOrder(
    result.order,
    result.whatsapp,
    result.created ? 201 : 200,
    eventId
  );
}
    if (result.order.paymentMethod === 'BANK_TRANSFER') {
      if (result.order.proofUploadTokenHash !== hashProofToken(input.proofToken!)) return NextResponse.json({ error: 'This checkout token does not match the saved order. Start checkout again.' }, { status: 409 });
      if (result.order.status === 'CANCELLED') return NextResponse.json({ error: 'This order has expired. Please place a new order.' }, { status: 409 });
      return bankTransferResponse(result.order, input.proofToken!, result.created ? 201 : 200);
    }
    if (result.order.status === 'CANCELLED' || result.order.paymentStatus === 'FAILED') {
      return NextResponse.json({ error: 'This card payment attempt was cancelled. Please refresh the basket and start again.' }, { status: 409 });
    }
    if (result.order.paymentStatus === 'PAID') return responseForOrder(result.order, result.whatsapp, 200);

    let tracker = result.order.providerReference;
    if (!tracker) {
      tracker = await createSafepayTracker(
        result.order.number,
        result.order.orderCurrency === 'USD' ? 'USD' : 'PKR',
        result.order.orderCurrency === 'USD' ? result.order.orderCurrencyTotal : result.order.total * 100,
      );
      await db.order.update({ where: { id: result.order.id }, data: { providerReference: tracker } });
    }
    const checkoutUrl = await createSafepayCheckoutUrl(tracker, result.order.number);
    return NextResponse.json({
      ok: true,
      orderNumber: result.order.number,
      total: result.order.total,
      discount: result.order.discount,
      shipping: result.order.shipping,
      paymentMethod: 'CARD',
      paymentStatus: result.order.paymentStatus,
      checkoutUrl,
    }, { status: result.created ? 201 : 200 });
  } catch (error) {
    if (createdOrderId) {
      try { await releaseUnlinkedCardOrder(createdOrderId); }
      catch { /* Preserve the original checkout error; an administrator can review the pending order. */ }
    }
    const code = error && typeof error === 'object' && 'code' in error ? (error as { code?: unknown }).code : null;
    if (code === 'P2002') {
      const prior = await db.order.findUnique({ where: { idempotencyKey: input.idempotencyKey }, include: { items: true } });
      if (prior && prior.paymentMethod === input.paymentMethod && prior.paymentMethod === 'COD') {
        return responseForOrder(prior, prior.whatsappNumber || '', 200);
      }
      if (prior && prior.paymentMethod === input.paymentMethod && prior.paymentMethod === 'CARD' && prior.providerReference) {
        try {
          const checkoutUrl = await createSafepayCheckoutUrl(prior.providerReference, prior.number);
          return NextResponse.json({ ok: true, orderNumber: prior.number, checkoutUrl, paymentMethod: 'CARD', paymentStatus: prior.paymentStatus }, { status: 200 });
        } catch { /* Return the safe general conflict response below. */ }
      }
    }
    if (code === 'P2034') return NextResponse.json({ error: 'The store is busy right now. Please press Place order again.' }, { status: 409 });
    if (code || !(error instanceof Error)) {
      console.error('Checkout failed:', error);
      return NextResponse.json({ error: 'Checkout failed. Please try again in a moment.' }, { status: 500 });
    }
    return NextResponse.json({ error: error.message }, { status: 409 });
  }
}
