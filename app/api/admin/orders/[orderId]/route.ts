import { NextResponse } from 'next/server';
import { requireAdmin, logAdminActivity } from '@/lib/admin-auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { finalizePaidOrder } from '@/lib/commerce';
import {
  FULFILLMENT_STATUS_OPTIONS,
  isOrderDeletable,
  isRevenueStatus,
  normalizeRevenueStatus,
  REVENUE_STATUS_META,
} from '@/lib/order-revenue';
import { verifyGatewayReference } from '@/lib/payment-service';
import { getBankTransferDetails } from '@/lib/utils';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface Body {
  action?: string;
  status?: string;
  revenueStatus?: string;
  note?: string;
  carrier?: string;
  tracking?: string;
  estimatedWindow?: string;
  payerName?: string;
  reason?: string;
}

function clean(value: unknown, max = 500): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

export async function POST(
  request: Request,
  { params }: { params: { orderId: string } }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const orderId = (params.orderId || '').trim();
  if (!orderId) {
    return NextResponse.json({ error: 'Order is required.' }, { status: 400 });
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: order } = await admin
    .from('orders')
    .select('*, items:order_items(*), payments(*)')
    .eq('id', orderId)
    .maybeSingle();

  if (!order) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  }

  const action = clean(body.action, 40);

  try {
    if (action === 'update_fulfillment') {
      const status = clean(body.status, 30);
      if (!(FULFILLMENT_STATUS_OPTIONS as readonly string[]).includes(status)) {
        return NextResponse.json({ error: 'Invalid fulfilment status.' }, { status: 400 });
      }
      if (status === 'dispatched' && order.fulfillment_status === 'pending') {
        return NextResponse.json(
          { error: 'Confirm payment or confirm the order before marking it dispatched.' },
          { status: 409 }
        );
      }

      const { error } = await admin.rpc('set_order_fulfillment', {
        p_order_id: orderId,
        p_status: status,
        p_admin: auth.admin.userId,
        p_note: clean(body.note) || null,
        p_carrier: clean(body.carrier, 120) || null,
        p_tracking: clean(body.tracking, 160) || null,
        p_estimated_window: clean(body.estimatedWindow, 160) || null,
      });
      if (error) {
        return NextResponse.json(
          { error: error.message || 'Could not update order status.' },
          { status: 500 }
        );
      }

      return NextResponse.json({ success: true, status });
    }

    if (action === 'set_revenue_status') {
      const nextStatus = clean(body.revenueStatus, 40);
      if (!isRevenueStatus(nextStatus)) {
        return NextResponse.json({ error: 'Invalid revenue category.' }, { status: 400 });
      }
      const previousStatus = normalizeRevenueStatus(order.revenue_status);
      if (previousStatus === nextStatus) {
        return NextResponse.json({
          success: true,
          revenue_status: nextStatus,
          unchanged: true,
        });
      }
      const { error } = await admin
        .from('orders')
        .update({ revenue_status: nextStatus, updated_at: new Date().toISOString() })
        .eq('id', orderId);
      if (error) {
        return NextResponse.json(
          { error: error.message || 'Could not update revenue category.' },
          { status: 500 }
        );
      }
      await logAdminActivity(auth.admin.userId, 'order.revenue_status_updated', 'order', orderId, {
        order_number: order.order_number,
        from: previousStatus,
        to: nextStatus,
        bucket: REVENUE_STATUS_META[nextStatus].bucket,
        total: Number(order.total),
      });
      return NextResponse.json({
        success: true,
        status: 'updated',
        revenue_status: nextStatus,
      });
    }

    if (action === 'confirm_payment') {
      if (order.payment_status === 'paid') {
        return NextResponse.json({ error: 'Order is already marked as paid.' }, { status: 409 });
      }
      const provider = String(order.payment_provider || 'manual');
      if (provider === 'paystack' || provider === 'flutterwave') {
        return NextResponse.json(
          {
            error:
              'This order uses an online gateway. Use "Verify with gateway" instead of manual confirmation.',
          },
          { status: 409 }
        );
      }

      const payments = (order.payments ?? []) as Array<{
        id: string;
        reference: string;
        status: string;
        metadata?: Record<string, unknown> | null;
      }>;
      // Outside-Lagos Pay on Delivery: the delivery fee was already paid online
      // through Paystack. Only the remaining balance is collected on delivery.
      const upfrontPaidAmount = Number(order.amount_paid || 0);
      const upfrontSettled =
        Number(order.upfront_amount || 0) > 0 &&
        Boolean(order.upfront_paid_at) &&
        upfrontPaidAmount > 0;
      const balanceDue = Math.max(0, Number(order.total) - upfrontPaidAmount);
      const settlementAmount = upfrontSettled ? balanceDue : Number(order.total);

      const pendingPayment =
        payments.find((p) => p.status === 'pending') || payments[0] || null;
      const reference = upfrontSettled
        ? `BALANCE-${order.order_number}`
        : pendingPayment?.reference || order.payment_reference || `MANUAL-${order.order_number}`;
      const metadata = pendingPayment?.metadata || {};
      const transfer = getBankTransferDetails(metadata);
      const payerName =
        clean(body.payerName, 160) ||
        transfer.payerName ||
        order.shipping_address?.full_name ||
        null;

      await finalizePaidOrder({
        orderId,
        provider: provider === 'bank_transfer' ? 'bank_transfer' : 'manual',
        reference,
        gatewayReference: transfer.transferReference || null,
        amount: settlementAmount,
        currency: 'NGN',
        payerName,
        metadata: {
          confirmed_manually_by: auth.admin.userId,
          confirmed_manually_at: new Date().toISOString(),
          transfer_metadata: metadata,
          ...(upfrontSettled
            ? {
                purpose: 'pay_on_delivery_balance',
                upfront_paid: upfrontPaidAmount,
                balance_settled: settlementAmount,
              }
            : {}),
        },
        note:
          clean(body.note) ||
          (upfrontSettled
            ? `Delivery balance of ${settlementAmount} confirmed collected manually by admin. Delivery fee was already paid online.`
            : `Payment confirmed manually by admin after verifying the ${provider === 'bank_transfer' ? 'bank transfer' : 'payment'}.`),
      });

      await logAdminActivity(auth.admin.userId, 'order.payment_confirmed', 'order', orderId, {
        order_number: order.order_number,
        reference,
        provider,
        amount: settlementAmount,
      });

      return NextResponse.json({ success: true, status: 'paid' });
    }

    if (action === 'verify_gateway') {
      const provider = String(order.payment_provider || '');
      const upfrontFlow =
        provider === 'pay_on_delivery' && Number(order.upfront_amount || 0) > 0;
      if (provider !== 'paystack' && provider !== 'flutterwave' && !upfrontFlow) {
        return NextResponse.json(
          { error: 'This order does not use an online payment gateway.' },
          { status: 400 }
        );
      }
      if (order.payment_status === 'paid') {
        return NextResponse.json({ success: true, status: 'already_paid' });
      }
      if (upfrontFlow && order.upfront_paid_at) {
        return NextResponse.json({ success: true, status: 'already_paid' });
      }
      const gatewayProvider = upfrontFlow ? 'paystack' : provider;
      const payments = (order.payments ?? []) as Array<{
        provider: string;
        reference: string;
        created_at: string;
      }>;
      const gatewayPayment = payments
        .filter((p) => p.provider === gatewayProvider)
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0];
      const reference = order.payment_reference || gatewayPayment?.reference || '';
      if (!reference) {
        return NextResponse.json(
          { error: 'No gateway reference is stored for this order yet.' },
          { status: 400 }
        );
      }
      const result = await verifyGatewayReference(reference);
      await logAdminActivity(auth.admin.userId, 'order.gateway_verified', 'order', orderId, {
        order_number: order.order_number,
        reference,
        gateway_status: result.status,
      });
      return NextResponse.json({ success: true, ...result });
    }

    if (action === 'mark_failed') {
      const payments = (order.payments ?? []) as Array<{ id: string; status: string }>;
      const target =
        payments.find((p) => p.status === 'pending') || payments[payments.length - 1] || null;
      if (!target) {
        return NextResponse.json(
          { error: 'No payment record exists for this order.' },
          { status: 400 }
        );
      }
      const reason = clean(body.reason, 300) || 'Marked as failed by admin';
      const { error } = await admin.rpc('mark_payment_failed', {
        p_payment_id: target.id,
        p_reason: reason,
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      await admin.from('order_timeline').insert({
        order_id: orderId,
        status: 'payment_failed',
        note: reason,
        created_by: auth.admin.userId,
      });
      await logAdminActivity(auth.admin.userId, 'order.payment_marked_failed', 'order', orderId, {
        order_number: order.order_number,
        reason,
      });
      return NextResponse.json({ success: true, status: 'failed' });
    }

    if (action === 'refund') {
      if (order.payment_status !== 'paid') {
        return NextResponse.json(
          { error: 'Only paid orders can be marked as refunded.' },
          { status: 409 }
        );
      }
      const note = clean(body.note) || 'Refund recorded by admin.';
      const { error: payErr } = await admin
        .from('payments')
        .update({ status: 'refunded', updated_at: new Date().toISOString() })
        .eq('order_id', orderId)
        .eq('status', 'paid');
      if (payErr) {
        return NextResponse.json({ error: payErr.message }, { status: 500 });
      }
      const { error: orderErr } = await admin
        .from('orders')
        .update({
          payment_status: 'refunded',
          revenue_status: 'returned',
          updated_at: new Date().toISOString(),
        })
        .eq('id', orderId);
      if (orderErr) {
        return NextResponse.json({ error: orderErr.message }, { status: 500 });
      }
      await admin.from('order_timeline').insert({
        order_id: orderId,
        status: 'refunded',
        note,
        created_by: auth.admin.userId,
      });
      await logAdminActivity(auth.admin.userId, 'order.refunded', 'order', orderId, {
        order_number: order.order_number,
        note,
      });
      return NextResponse.json({ success: true, status: 'refunded' });
    }

    return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  } catch (err) {
    console.error('Admin order action failed:', err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : 'Could not update the order. Please try again.',
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: { orderId: string } }
) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const orderId = (params.orderId || '').trim();
  if (!orderId) {
    return NextResponse.json({ error: 'Order is required.' }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: order } = await admin
    .from('orders')
    .select('id, order_number, payment_status, fulfillment_status, revenue_status, total')
    .eq('id', orderId)
    .maybeSingle();

  if (!order) {
    return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  }

  if (!isOrderDeletable(order)) {
    return NextResponse.json(
      {
        error:
          'Paid orders cannot be deleted while active. Mark the order as returned or cancelled first.',
      },
      { status: 409 }
    );
  }

  // Clean up child tables that may not cascade before removing the order row.
  await admin.from('delivery_records').delete().eq('order_id', orderId);
  await admin.from('payments').delete().eq('order_id', orderId);
  await admin.from('order_timeline').delete().eq('order_id', orderId);
  await admin.from('order_items').delete().eq('order_id', orderId);

  const { error } = await admin.from('orders').delete().eq('id', orderId);
  if (error) {
    return NextResponse.json(
      { error: error.message || 'Could not delete order.' },
      { status: 500 }
    );
  }

  await logAdminActivity(auth.admin.userId, 'order.deleted', 'order', orderId, {
    order_number: order.order_number,
    payment_status: order.payment_status,
    fulfillment_status: order.fulfillment_status,
    revenue_status: order.revenue_status,
    total: Number(order.total),
  });

  return NextResponse.json({ success: true });
}
