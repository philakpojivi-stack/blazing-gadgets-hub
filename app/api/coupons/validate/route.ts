import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  CommerceError,
  resolveOrderQuote,
  validateCouponForOrder,
} from '@/lib/commerce';
import { checkRateLimit, getClientIp, tooManyRequests } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`coupon:${ip}`, 20, 5 * 60 * 1000);
  if (!limit.allowed) return tooManyRequests(limit.retryAfterSeconds);

  try {
    const body = (await request.json()) as {
      code?: string;
      items?: { productId: string; variantId?: string | null; quantity: number }[];
      subtotal?: number;
    };
    if (!body.code || typeof body.code !== 'string') {
      return NextResponse.json({ error: 'Coupon code is required.' }, { status: 400 });
    }

    if (Array.isArray(body.items) && body.items.length > 0) {
      const quote = await resolveOrderQuote({ items: body.items, couponCode: body.code });
      return NextResponse.json({
        code: quote.couponCode,
        discountAmount: quote.discountAmount,
        subtotal: quote.subtotal,
        shippingMethod: quote.shippingMethod.name,
        shippingCost: quote.shippingCost,
        total: quote.total,
      });
    }

    // Fallback when only a subtotal is supplied: calculate percentage/fixed
    // discount server-side against the database coupon (never trusts a client
    // discount amount, and the order total is recalculated again at checkout).
    const subtotal = Number(body.subtotal);
    if (!Number.isFinite(subtotal) || subtotal <= 0) {
      return NextResponse.json({ error: 'Add items to your cart first.' }, { status: 400 });
    }
    const admin = createAdminClient();
    const result = await validateCouponForOrder(
      body.code,
      [
        {
          product_id: '00000000-0000-0000-0000-000000000000',
          category_id: null,
          line_total: subtotal,
        },
      ],
      subtotal,
      admin
    );
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof CommerceError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error('Coupon validation error:', err);
    return NextResponse.json({ error: 'Could not validate coupon.' }, { status: 500 });
  }
}
