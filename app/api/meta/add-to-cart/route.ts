import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { sendMetaEvent } from '@/lib/meta-capi';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const { productId, eventId, currency, quantity } = body;

    if (
      typeof productId !== 'string' ||
      typeof eventId !== 'string' ||
      !/^[a-zA-Z0-9_-]{1,100}$/.test(eventId) ||
      !['PKR', 'USD'].includes(currency) ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 20
    ) {
      return NextResponse.json(
        { error: 'Invalid event data.' },
        { status: 400 }
      );
    }

    const product = await db.product.findFirst({
      where: {
        id: productId,
        active: true,
        category: { active: true },
      },
      select: {
        id: true,
        name: true,
        slug: true,
        price: true,
        priceUsdCents: true,
      },
    });

    if (!product) {
      return NextResponse.json(
        { error: 'Product not found.' },
        { status: 404 }
      );
    }

    const unitPrice =
      currency === 'USD'
        ? product.priceUsdCents !== null
          ? product.priceUsdCents / 100
          : null
        : product.price;

    if (unitPrice === null) {
      return NextResponse.json(
        { error: 'USD price unavailable.' },
        { status: 400 }
      );
    }

    const cookieHeader = req.headers.get('cookie') || '';

    const getCookie = (name: string) => {
      const match = cookieHeader.match(
        new RegExp(`(?:^|;\\s*)${name}=([^;]*)`)
      );
      return match ? decodeURIComponent(match[1]) : undefined;
    };

    const result = await sendMetaEvent({
      eventName: 'AddToCart',
      eventId,
      eventSourceUrl:
        req.headers.get('referer') ||
        `https://ascollectionofficial.store/product/${product.slug}`,
      actionSource: 'website',
      userData: {
        clientIpAddress:
          req.headers.get('x-forwarded-for')?.split(',')[0]?.trim(),
        clientUserAgent: req.headers.get('user-agent'),
        fbp: getCookie('_fbp'),
        fbc: getCookie('_fbc'),
      },
      customData: {
        content_ids: [product.id],
        content_type: 'product',
        content_name: product.name,
        value: unitPrice * quantity,
        currency,
        num_items: quantity,
      },
    });

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: 'Meta CAPI request failed.' },
        { status: 502 }
      );
    }

    return NextResponse.json({ success: true });

  } catch (error) {
    console.error('AddToCart API error:', error);

    return NextResponse.json(
      { error: 'Unable to send AddToCart event.' },
      { status: 500 }
    );
  }
}
