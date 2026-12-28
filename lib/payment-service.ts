import { createAdminClient } from '@/lib/supabase/admin';
import { finalizePaidOrder, finalizeUpfrontDeliveryFee } from '@/lib/commerce';
import {
  verifyFlutterwaveTransaction,
  verifyPaystackTransaction,
} from '@/lib/payments';

export interface VerificationResult {
  status: 'paid' | 'upfront_paid' | 'already_paid' | 'pending' | 'failed';
  orderNumber?: string;
  publicToken?: string;
  message?: string;
  amountPaid?: number;
  balanceDue?: number;
}

async function loadPaymentContext(reference: string) {
  const admin = createAdminClient();
  const { data: payment } = await admin
    .from('payments')
    .select('id, order_id, provider, reference, amount, status')
    .eq('reference', reference)
    .maybeSingle();

  let orderId = payment?.order_id || null;
  let provider = payment?.provider || null;

  if (!orderId) {
    const { data: order } = await admin
      .from('orders')
      .select('id, order_number, payment_provider, payment_status, public_token')
      .eq('payment_reference', reference)
      .maybeSingle();
    if (order) {
      orderId = order.id;
      provider = order.payment_provider;
    }
  }

  if (!orderId) return null;

  const { data: order } = await admin
    .from('orders')
    .select(
      'id, order_number, total, payment_status, fulfillment_status, public_token, payment_provider, upfront_amount, amount_paid, upfront_paid_at'
    )
    .eq('id', orderId)
    .maybeSingle();
  if (!order) return null;

  return { admin, payment, order, provider: provider || order.payment_provider };
}

function isUpfrontDeliveryFeeOrder(order: {
  payment_provider?: string | null;
  upfront_amount?: number | string | null;
}): boolean {
  return (
    order.payment_provider === 'pay_on_delivery' &&
    Number(order.upfront_amount || 0) > 0
  );
}

/**
 * Verifies a Paystack transaction directly with Paystack's API and marks the
 * order paid — or, for an outside-Lagos Pay on Delivery order, records only
 * the upfront delivery fee and keeps the balance due on delivery.
 */
export async function verifyAndFinalizePaystack(reference: string): Promise<VerificationResult> {
  const ctx = await loadPaymentContext(reference);
  if (!ctx) return { status: 'failed', message: 'Payment reference not found.' };

  const { admin, payment, order } = ctx;
  const upfrontFlow = isUpfrontDeliveryFeeOrder(order);

  if (order.payment_status === 'paid') {
    return { status: 'already_paid', orderNumber: order.order_number, publicToken: order.public_token };
  }
  if (upfrontFlow && order.upfront_paid_at) {
    return {
      status: 'upfront_paid',
      orderNumber: order.order_number,
      publicToken: order.public_token,
      message: 'Delivery fee has already been confirmed. The balance is due on delivery.',
      amountPaid: Number(order.amount_paid || 0),
      balanceDue: Math.max(0, Number(order.total) - Number(order.amount_paid || 0)),
    };
  }

  let tx;
  try {
    tx = await verifyPaystackTransaction(reference);
  } catch (err) {
    return {
      status: 'pending',
      orderNumber: order.order_number,
      publicToken: order.public_token,
      message: err instanceof Error ? err.message : 'Verification unavailable',
    };
  }

  if (tx.status !== 'success') {
    if (payment?.id) {
      await admin.rpc('mark_payment_failed', {
        p_payment_id: payment.id,
        p_reason: `Paystack status: ${tx.status || 'unknown'}`,
      });
    }
    return {
      status: 'failed',
      orderNumber: order.order_number,
      publicToken: order.public_token,
      message: 'Payment was not successful.',
    };
  }

  const paidAmount = tx.amount / 100;
  const expectedAmount = upfrontFlow
    ? Number(order.upfront_amount || 0)
    : Number(order.total);
  if (Math.round(paidAmount * 100) < Math.round(expectedAmount * 100)) {
    return {
      status: 'pending',
      orderNumber: order.order_number,
      publicToken: order.public_token,
      message: upfrontFlow
        ? 'Paid amount does not match the delivery fee. Please contact support.'
        : 'Paid amount does not match the order total. Please contact support.',
    };
  }
  if (tx.currency && tx.currency.toUpperCase() !== 'NGN') {
    return {
      status: 'pending',
      orderNumber: order.order_number,
      publicToken: order.public_token,
      message: 'Unexpected payment currency. Please contact support.',
    };
  }

  if (upfrontFlow) {
    const result = await finalizeUpfrontDeliveryFee({
      orderId: order.id,
      provider: 'paystack',
      reference,
      gatewayReference: tx.reference,
      amount: paidAmount,
      currency: 'NGN',
      payerName: tx.customerEmail || null,
      metadata: {
        purpose: 'upfront_delivery_fee',
        payment_type: 'upfront_delivery_fee',
        paystack_reference: tx.reference,
        paystack_channel: tx.channel,
        paystack_paid_at: tx.paidAt,
      },
      note: `Delivery fee paid online by card via Paystack and verified (${reference}). Balance is due on delivery.`,
    });

    return {
      status: 'upfront_paid',
      orderNumber: order.order_number,
      publicToken: order.public_token,
      message: 'Delivery fee confirmed. The balance is due on delivery.',
      amountPaid: result.amount_paid,
      balanceDue: result.balance_due,
    };
  }

  const result = await finalizePaidOrder({
    orderId: order.id,
    provider: 'paystack',
    reference,
    gatewayReference: tx.reference,
    amount: paidAmount,
    currency: 'NGN',
    payerName: tx.customerEmail || null,
    metadata: {
      paystack_reference: tx.reference,
      paystack_channel: tx.channel,
      paystack_paid_at: tx.paidAt,
    },
    note: `Paystack payment verified (${reference})`,
  });

  return {
    status: result.status === 'already_paid' ? 'already_paid' : 'paid',
    orderNumber: order.order_number,
    publicToken: order.public_token,
  };
}

export async function verifyAndFinalizeFlutterwave(reference: string): Promise<VerificationResult> {
  const ctx = await loadPaymentContext(reference);
  if (!ctx) return { status: 'failed', message: 'Payment reference not found.' };

  const { admin, payment, order } = ctx;
  if (order.payment_status === 'paid') {
    return { status: 'already_paid', orderNumber: order.order_number, publicToken: order.public_token };
  }

  let tx;
  try {
    tx = await verifyFlutterwaveTransaction(reference);
  } catch (err) {
    return {
      status: 'pending',
      orderNumber: order.order_number,
      publicToken: order.public_token,
      message: err instanceof Error ? err.message : 'Verification unavailable',
    };
  }

  if (tx.status !== 'successful') {
    if (payment?.id) {
      await admin.rpc('mark_payment_failed', {
        p_payment_id: payment.id,
        p_reason: `Flutterwave status: ${tx.status || 'unknown'}`,
      });
    }
    return {
      status: 'failed',
      orderNumber: order.order_number,
      publicToken: order.public_token,
      message: 'Payment was not successful.',
    };
  }

  if (Math.round(tx.amount * 100) < Math.round(Number(order.total) * 100)) {
    return {
      status: 'pending',
      orderNumber: order.order_number,
      publicToken: order.public_token,
      message: 'Paid amount does not match the order total. Please contact support.',
    };
  }
  if (tx.currency && tx.currency.toUpperCase() !== 'NGN') {
    return {
      status: 'pending',
      orderNumber: order.order_number,
      publicToken: order.public_token,
      message: 'Unexpected payment currency. Please contact support.',
    };
  }

  const result = await finalizePaidOrder({
    orderId: order.id,
    provider: 'flutterwave',
    reference,
    gatewayReference: tx.transactionId,
    amount: tx.amount,
    currency: 'NGN',
    payerName: tx.customerEmail || null,
    metadata: {
      flutterwave_tx_ref: tx.txRef,
      flutterwave_transaction_id: tx.transactionId,
    },
    note: `Flutterwave payment verified (${reference})`,
  });

  return {
    status: result.status === 'already_paid' ? 'already_paid' : 'paid',
    orderNumber: order.order_number,
    publicToken: order.public_token,
  };
}

export async function verifyGatewayReference(reference: string): Promise<VerificationResult> {
  const admin = createAdminClient();
  const { data: payment } = await admin
    .from('payments')
    .select('provider')
    .eq('reference', reference)
    .maybeSingle();

  let provider = payment?.provider;
  if (!provider) {
    const { data: order } = await admin
      .from('orders')
      .select('payment_provider, upfront_amount')
      .eq('payment_reference', reference)
      .maybeSingle();
    provider = order?.payment_provider || null;
    if (provider === 'pay_on_delivery' && Number(order?.upfront_amount || 0) > 0) {
      provider = 'paystack';
    }
  }

  if (provider === 'paystack') return verifyAndFinalizePaystack(reference);
  if (provider === 'flutterwave') return verifyAndFinalizeFlutterwave(reference);
  return { status: 'failed', message: 'Unsupported payment provider for this reference.' };
}
