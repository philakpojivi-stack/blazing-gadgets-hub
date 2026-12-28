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
      .select(
        'id, order_number, public_token, payment_status, payment_provider, payment_reference, total, upfront_amount, amount_paid, upfront_paid_at'
      )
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
    const upfrontFlow =
      provider === 'pay_on_delivery' && Number(order.upfront_amount || 0) > 0;

    if (upfrontFlow && order.upfront_paid_at) {
      return NextResponse.json({
        status: 'upfront_paid',
        orderNumber: order.order_number,
        publicToken: order.public_token,
        message: 'Delivery fee has already been confirmed. The balance is due on delivery.',
        amountPaid: Number(order.amount_paid || 0),
        balanceDue: Math.max(0, Number(order.total || 0) - Number(order.amount_paid || 0)),
      });
    }

    if (!upfrontFlow && provider !== 'paystack' && provider !== 'flutterwave') {
      return NextResponse.json({
        status: 'pending',
        orderNumber: order.order_number,
        publicToken: order.public_token,
        message:
          provider === 'bank_transfer'
            ? 'Bank transfers are confirmed manually by our team after verification.'
            : provider === 'pay_on_delivery'
            ? 'This Pay on Delivery order is paid when it arrives. No online payment is due now.'
            : 'This order does not use an online payment gateway.',
      });
    }

    // Outside-Lagos Pay on Delivery uses Paystack to collect the delivery fee.
    const gatewayProvider = upfrontFlow ? 'paystack' : provider;
    const reference = order.payment_reference;
    if (!reference) {
      // Fall back to the most recent payment record for this order.
      const { data: payment } = await admin
        .from('payments')
        .select('reference')
        .eq('order_id', order.id)
        .eq('provider', gatewayProvider)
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
        amountPaid: result.amountPaid,
        balanceDue: result.balanceDue,
      });
    }

    const result = await verifyGatewayReference(reference);
    return NextResponse.json({
      status: result.status,
      orderNumber: result.orderNumber || order.order_number,
      publicToken: result.publicToken || order.public_token,
      message: result.message || null,
      amountPaid: result.amountPaid,
      balanceDue: result.balanceDue,
    });
  } catch (err) {
    console.error('Payment verification error:', err);
    return NextResponse.json(
      { error: 'We could not verify this payment right now. Please try again shortly.' },
      { status: 500 }
    );
  }
}
