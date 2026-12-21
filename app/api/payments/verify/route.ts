import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { verifyGatewayReference } from '@/lib/payment-service';
import { checkRateLimit, getClientIp, tooManyRequests } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`verify:${ip}`, 30, 5 * 60 * 1000);
  if (!limit.allowed) return tooManyRequests(limit.retryAfterSeconds);

  let body: { orderNumber?: string; token?: string };
  try {
    body = (await request.json()) as { orderNumber?: string; token?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const orderNumber = (body.orderNumber || '').trim().toUpperCase();
  const token = (body.token || '').trim();
  if (!orderNumber || !token) {
    return NextResponse.json({ error: 'Order verification details are required.' }, { status: 400 });
  }

  try {
    const admin = createAdminClient();
    const { data: order } = await admin
      .from('orders')
      .select('id, order_number, public_token, payment_status, payment_provider, payment_reference')
      .eq('order_number', orderNumber)
      .maybeSingle();

    if (!order || order.public_token !== token) {
      return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    }

    if (order.payment_status === 'paid') {
      return NextResponse.json({
        status: 'already_paid',
        orderNumber: order.order_number,
        publicToken: order.public_token,
        message: 'Payment has already been confirmed.',
      });
    }

    const provider = order.payment_provider;
    if (provider !== 'paystack' && provider !== 'flutterwave') {
      return NextResponse.json({
        status: 'pending',
        orderNumber: order.order_number,
        publicToken: order.public_token,
        message:
          provider === 'bank_transfer'
            ? 'Bank transfers are confirmed manually by our team after verification.'
            : 'This order does not use an online payment gateway.',
      });
    }

    const reference = order.payment_reference;
    if (!reference) {
      // Fall back to the most recent payment record for this order.
      const { data: payment } = await admin
        .from('payments')
        .select('reference')
        .eq('order_id', order.id)
        .eq('provider', provider)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!payment?.reference) {
        return NextResponse.json({
          status: 'pending',
          orderNumber: order.order_number,
          publicToken: order.public_token,
          message: 'No payment reference found yet. If you have paid, please contact support.',
        });
      }
      const result = await verifyGatewayReference(payment.reference);
      return NextResponse.json({
        status: result.status,
        orderNumber: result.orderNumber || order.order_number,
        publicToken: result.publicToken || order.public_token,
        message: result.message || null,
      });
    }

    const result = await verifyGatewayReference(reference);
    return NextResponse.json({
      status: result.status,
      orderNumber: result.orderNumber || order.order_number,
      publicToken: result.publicToken || order.public_token,
      message: result.message || null,
    });
  } catch (err) {
    console.error('Payment verification error:', err);
    return NextResponse.json(
      { error: 'We could not verify this payment right now. Please try again shortly.' },
      { status: 500 }
    );
  }
}
