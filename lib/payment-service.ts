import { createAdminClient } from '@/lib/supabase/admin';
import { finalizePaidOrder } from '@/lib/commerce';
import {
  verifyFlutterwaveTransaction,
  verifyPaystackTransaction,
} from '@/lib/payments';

export interface VerificationResult {
  status: 'paid' | 'already_paid' | 'pending' | 'failed';
  orderNumber?: string;
  publicToken?: string;
  message?: string;
}

async function loadPaymentContext(reference: string) {
  const admin = createAdminClient();
  const { data: payment } = await admin
    .from('payments')
    .select('id, order_id, provider, reference, amount, status, order:orders(id, order_number, public_token, total, currency_code:total, payment_status, email)')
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
    .select('id, order_number, total, payment_status, fulfillment_status, public_token, payment_provider')
    .eq('id', orderId)
    .maybeSingle();
  if (!order) return null;

  return { admin, payment, order, provider: provider || order.payment_provider };
}

/**
 * Verifies a Paystack transaction directly with Paystack's API and marks the
 * order paid only if the reference, amount and currency all match.
 */
export async function verifyAndFinalizePaystack(reference: string): Promise<VerificationResult> {
  const ctx = await loadPaymentContext(reference);
  if (!ctx) return { status: 'failed', message: 'Payment reference not found.' };

  const { admin, payment, order } = ctx;
  if (order.payment_status === 'paid') {
    return { status: 'already_paid', orderNumber: order.order_number, publicToken: order.public_token };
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
  if (Math.round(paidAmount * 100) < Math.round(Number(order.total) * 100)) {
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
      .select('payment_provider')
      .eq('payment_reference', reference)
      .maybeSingle();
    provider = order?.payment_provider || null;
  }

  if (provider === 'paystack') return verifyAndFinalizePaystack(reference);
  if (provider === 'flutterwave') return verifyAndFinalizeFlutterwave(reference);
  return { status: 'failed', message: 'Unsupported payment provider for this reference.' };
}
