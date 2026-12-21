import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { checkRateLimit, getClientIp, tooManyRequests } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`bank-transfer:${ip}`, 10, 10 * 60 * 1000);
  if (!limit.allowed) return tooManyRequests(limit.retryAfterSeconds);

  try {
    const body = (await request.json()) as {
      orderNumber?: string;
      token?: string;
      payerName?: string;
      transferReference?: string;
      proofUrl?: string;
      note?: string;
    };

    const orderNumber = (body.orderNumber || '').trim().toUpperCase();
    const token = (body.token || '').trim();
    const transferReference = (body.transferReference || '').trim();
    const payerName = (body.payerName || '').trim();

    if (!orderNumber || !token) {
      return NextResponse.json({ error: 'Order verification failed.' }, { status: 400 });
    }
    if (transferReference.length < 3) {
      return NextResponse.json({ error: 'Enter the transfer reference or narration.' }, { status: 400 });
    }
    if (body.proofUrl && !/^https?:\/\//i.test(body.proofUrl.trim())) {
      return NextResponse.json({ error: 'Receipt link must be a valid URL.' }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: order } = await admin
      .from('orders')
      .select('id, order_number, public_token, payment_status, payment_provider')
      .eq('order_number', orderNumber)
      .maybeSingle();

    if (!order || order.public_token !== token) {
      return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    }
    if (order.payment_status === 'paid') {
      return NextResponse.json({ error: 'This order is already confirmed as paid.' }, { status: 409 });
    }

    const metadata = {
      bank_transfer: {
        payer_name: payerName || null,
        transfer_reference: transferReference,
        proof_url: body.proofUrl?.trim() || null,
        note: (body.note || '').trim().slice(0, 500) || null,
        submitted_at: new Date().toISOString(),
        status: 'awaiting_manual_verification',
      },
    };

    const { data: payment } = await admin
      .from('payments')
      .select('id, metadata')
      .eq('order_id', order.id)
      .eq('provider', 'bank_transfer')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (payment) {
      await admin
        .from('payments')
        .update({
          payer_name: payerName || null,
          metadata: { ...(payment.metadata || {}), ...metadata },
          updated_at: new Date().toISOString(),
        })
        .eq('id', payment.id);
    }

    await admin.from('order_timeline').insert({
      order_id: order.id,
      status: 'bank_transfer_submitted',
      note: `Bank transfer details submitted (ref: ${transferReference}). Our team will verify and confirm your order.`,
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Bank transfer submission error:', err);
    return NextResponse.json({ error: 'Could not submit transfer details.' }, { status: 500 });
  }
}
