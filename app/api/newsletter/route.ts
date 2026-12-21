import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import {
  checkRateLimit,
  getClientIp,
  isHoneypotFilled,
  isValidEmail,
  tooManyRequests,
} from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`newsletter:${ip}`, 6, 10 * 60 * 1000);
  if (!limit.allowed) return tooManyRequests(limit.retryAfterSeconds);

  try {
    const body = (await request.json()) as {
      email?: string;
      consent?: boolean;
      honeypot?: string;
      source?: string;
    };
    if (isHoneypotFilled(body.honeypot)) {
      return NextResponse.json({ success: true });
    }

    const email = (body.email || '').trim().toLowerCase();
    if (!isValidEmail(email)) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }
    if (body.consent !== true) {
      return NextResponse.json(
        { error: 'Please agree to receive email updates before subscribing.' },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const now = new Date().toISOString();
    const { data: existing } = await admin
      .from('subscribers')
      .select('id, consent')
      .ilike('email', email)
      .maybeSingle();

    if (existing) {
      if (existing.consent) {
        return NextResponse.json({ success: true, message: 'You are already subscribed.' });
      }
      await admin
        .from('subscribers')
        .update({ consent: true, consent_at: now, source: body.source || 'website' })
        .eq('id', existing.id);
      return NextResponse.json({ success: true, message: 'Subscription confirmed.' });
    }

    const { error } = await admin.from('subscribers').insert({
      email,
      consent: true,
      consent_at: now,
      source: (body.source || 'website').slice(0, 60),
    });
    if (error) {
      if (error.code === '23505') {
        return NextResponse.json({ success: true, message: 'You are already subscribed.' });
      }
      console.error('Newsletter insert error:', error);
      return NextResponse.json({ error: 'Could not subscribe right now.' }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: 'Subscription confirmed.' });
  } catch (err) {
    console.error('Newsletter error:', err);
    return NextResponse.json({ error: 'Could not subscribe right now.' }, { status: 500 });
  }
}
