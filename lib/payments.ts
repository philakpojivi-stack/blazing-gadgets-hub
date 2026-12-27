import crypto from 'crypto';

export function isPaystackConfigured(): boolean {
  return Boolean(process.env.PAYSTACK_SECRET_KEY && process.env.PAYSTACK_SECRET_KEY.trim());
}

export function isFlutterwaveConfigured(): boolean {
  return Boolean(process.env.FLUTTERWAVE_SECRET_KEY && process.env.FLUTTERWAVE_SECRET_KEY.trim());
}

export interface PaystackInitResult {
  authorizationUrl: string;
  reference: string;
}

export async function initializePaystackTransaction(params: {
  email: string;
  amountNaira: number;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
}): Promise<PaystackInitResult> {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) throw new Error('Paystack is not configured.');

  const response = await fetch('https://api.paystack.co/transaction/initialize', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: params.email,
      amount: Math.round(params.amountNaira * 100),
      currency: 'NGN',
      reference: params.reference,
      callback_url: params.callbackUrl,
      channels: ['card'],
      metadata: params.metadata || {},
    }),
    cache: 'no-store',
  });

  const json = (await response.json()) as {
    status?: boolean;
    message?: string;
    data?: { authorization_url?: string; reference?: string };
  };

  if (!response.ok || !json.status || !json.data?.authorization_url) {
    throw new Error(json.message || 'Could not start Paystack payment.');
  }

  return {
    authorizationUrl: json.data.authorization_url,
    reference: json.data.reference || params.reference,
  };
}

export interface PaystackTransaction {
  status: string;
  reference: string;
  amount: number; // kobo
  currency: string;
  paidAt?: string | null;
  gatewayResponse?: string | null;
  channel?: string | null;
  customerEmail?: string | null;
  metadata?: Record<string, unknown>;
  raw: Record<string, unknown>;
}

export async function verifyPaystackTransaction(reference: string): Promise<PaystackTransaction> {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) throw new Error('Paystack is not configured.');

  const response = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
    {
      headers: { Authorization: `Bearer ${secret}` },
      cache: 'no-store',
    }
  );
  const json = (await response.json()) as {
    status?: boolean;
    message?: string;
    data?: Record<string, unknown>;
  };
  if (!response.ok || !json.status || !json.data) {
    throw new Error(json.message || 'Could not verify Paystack payment.');
  }
  const d = json.data;
  const customer = (d.customer as { email?: string } | undefined) || undefined;
  return {
    status: String(d.status || ''),
    reference: String(d.reference || reference),
    amount: Number(d.amount || 0),
    currency: String(d.currency || 'NGN'),
    paidAt: (d.paid_at as string | undefined) || null,
    gatewayResponse: (d.gateway_response as string | undefined) || null,
    channel: (d.channel as string | undefined) || null,
    customerEmail: customer?.email || null,
    metadata: (d.metadata as Record<string, unknown> | undefined) || {},
    raw: d,
  };
}

export function verifyPaystackSignature(rawBody: string, signature: string | null): boolean {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret || !signature) return false;
  const expected = crypto.createHmac('sha512', secret).update(rawBody).digest('hex');
  try {
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(signature, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export async function initializeFlutterwavePayment(params: {
  email: string;
  amountNaira: number;
  reference: string;
  orderNumber: string;
  customerName: string;
  phone?: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
}): Promise<{ authorizationUrl: string; reference: string }> {
  const secret = process.env.FLUTTERWAVE_SECRET_KEY;
  if (!secret) throw new Error('Flutterwave is not configured.');

  const response = await fetch('https://api.flutterwave.com/v3/payments', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secret}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      tx_ref: params.reference,
      amount: params.amountNaira,
      currency: 'NGN',
      redirect_url: params.callbackUrl,
      payment_options: 'card,banktransfer,ussd',
      customer: {
        email: params.email,
        name: params.customerName,
        phonenumber: params.phone || undefined,
      },
      meta: {
        order_number: params.orderNumber,
        ...(params.metadata || {}),
      },
      customizations: {
        title: 'Blazing Gadgets Hub',
        description: `Payment for order ${params.orderNumber}`,
      },
    }),
    cache: 'no-store',
  });

  const json = (await response.json()) as {
    status?: string;
    message?: string;
    data?: { link?: string };
  };
  if (!response.ok || json.status !== 'success' || !json.data?.link) {
    throw new Error(json.message || 'Could not start Flutterwave payment.');
  }
  return { authorizationUrl: json.data.link, reference: params.reference };
}

export interface FlutterwaveTransaction {
  status: string;
  txRef: string;
  transactionId: string | null;
  amount: number; // NGN major units
  currency: string;
  customerEmail?: string | null;
  meta?: Record<string, unknown>;
  raw: Record<string, unknown>;
}

export async function verifyFlutterwaveTransaction(txRef: string): Promise<FlutterwaveTransaction> {
  const secret = process.env.FLUTTERWAVE_SECRET_KEY;
  if (!secret) throw new Error('Flutterwave is not configured.');

  const response = await fetch(
    `https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(txRef)}`,
    {
      headers: { Authorization: `Bearer ${secret}` },
      cache: 'no-store',
    }
  );
  const json = (await response.json()) as {
    status?: string;
    message?: string;
    data?: Record<string, unknown>;
  };
  if (!response.ok || json.status !== 'success' || !json.data) {
    throw new Error(json.message || 'Could not verify Flutterwave payment.');
  }
  const d = json.data;
  const customer = (d.customer as { email?: string } | undefined) || undefined;
  return {
    status: String(d.status || ''),
    txRef: String(d.tx_ref || txRef),
    transactionId: d.id !== undefined && d.id !== null ? String(d.id) : null,
    amount: Number(d.amount || 0),
    currency: String(d.currency || 'NGN'),
    customerEmail: customer?.email || null,
    meta: (d.meta as Record<string, unknown> | undefined) || {},
    raw: d,
  };
}

export function verifyFlutterwaveWebhookHash(hash: string | null): boolean {
  const expected = process.env.FLUTTERWAVE_WEBHOOK_HASH;
  if (!expected || !hash) return false;
  try {
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(hash, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
