import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { checkRateLimit, getClientIp, isValidEmail, tooManyRequests } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`order-lookup:${ip}`, 10, 5 * 60 * 1000);
  if (!limit.allowed) return tooManyRequests(limit.retryAfterSeconds);

  try {
    const body = (await request.json()) as { orderNumber?: string; email?: string };
    const orderNumber = (body.orderNumber || '').trim().toUpperCase();
    const email = (body.email || '').trim().toLowerCase();

    if (!orderNumber || !isValidEmail(email)) {
      return NextResponse.json(
        { error: 'Enter your order number and the email address used at checkout.' },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const { data: order } = await admin
      .from('orders')
      .select('order_number, public_token, email')
      .eq('order_number', orderNumber)
      .maybeSingle();

    if (!order || (order.email || '').toLowerCase() !== email) {
      return NextResponse.json(
        { error: 'No order matches those details. Please check and try again.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      orderNumber: order.order_number,
      publicToken: order.public_token,
    });
  } catch (err) {
    console.error('Order lookup error:', err);
    return NextResponse.json({ error: 'Could not look up order right now.' }, { status: 500 });
  }
}
