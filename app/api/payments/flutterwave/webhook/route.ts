import { NextResponse } from 'next/server';
import { verifyFlutterwaveWebhookHash } from '@/lib/payments';
import { verifyAndFinalizeFlutterwave } from '@/lib/payment-service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const signature = request.headers.get('verif-hash');
  if (!verifyFlutterwaveWebhookHash(signature)) {
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
  }

  let event: { event?: string; data?: { tx_ref?: string; status?: string; id?: number | string } };
  try {
    event = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid payload.' }, { status: 400 });
  }

  const eventType = event.event || (event.data ? 'charge.completed' : '');
  try {
    if (
      (eventType === 'charge.completed' || eventType === 'charge.success') &&
      event.data?.tx_ref
    ) {
      const result = await verifyAndFinalizeFlutterwave(event.data.tx_ref);
      return NextResponse.json({ received: true, status: result.status });
    }
    return NextResponse.json({ received: true });
  } catch (err) {
    console.error('Flutterwave webhook processing error:', err);
    return NextResponse.json({ error: 'Webhook processing failed.' }, { status: 500 });
  }
}
