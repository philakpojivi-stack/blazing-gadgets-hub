import { NextResponse } from 'next/server';
import { verifyPaystackSignature } from '@/lib/payments';
import { verifyAndFinalizePaystack } from '@/lib/payment-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get('x-paystack-signature');

  if (!verifyPaystackSignature(rawBody, signature)) {
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
  }

  let event: { event?: string; data?: { reference?: string; status?: string } };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 });
  }

  try {
    if (event.event === 'charge.success' && event.data?.reference) {
      const result = await verifyAndFinalizePaystack(event.data.reference);
      return NextResponse.json({ received: true, status: result.status });
    }
    if (event.event === 'charge.failed' && event.data?.reference) {
      // Verification call in verifyAndFinalizePaystack will mark it failed if needed.
      return NextResponse.json({ received: true });
    }
    return NextResponse.json({ received: true });
  } catch (err) {
    console.error('Paystack webhook processing error:', err);
    // Returning 500 asks Paystack to retry the webhook.
    return NextResponse.json({ error: 'Webhook processing failed.' }, { status: 500 });
  }
}
