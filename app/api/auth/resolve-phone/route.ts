import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { phoneKey } from '@/lib/utils';

/**
 * Resolve a phone number to the email address it is registered with.
 * Supabase password auth is email based, so the sign-in form sends the phone
 * here first and then authenticates with the returned address.
 *
 * POST { phone: string } -> { email: string | null }
 */
export const dynamic = 'force-dynamic';

// Very small in-memory throttle: 8 lookups per IP per minute.
const hits = new Map<string, { count: number; resetAt: number }>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || entry.resetAt < now) {
    hits.set(ip, { count: 1, resetAt: now + 60_000 });
    return false;
  }
  entry.count += 1;
  return entry.count > 8;
}

export async function POST(request: Request) {
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown';
  if (rateLimited(ip)) {
    return NextResponse.json(
      { error: 'Too many attempts. Please wait a minute and try again.' },
      { status: 429 }
    );
  }

  let phone = '';
  try {
    const body = (await request.json()) as { phone?: string };
    phone = String(body.phone || '').trim();
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const key = phoneKey(phone);
  if (key.length < 10) {
    return NextResponse.json({ error: 'Enter a valid phone number.' }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from('profiles')
    .select('email, phone')
    .ilike('phone', `%${key}%`)
    .limit(1)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: 'Phone sign-in is temporarily unavailable. Please sign in with your email.' },
      { status: 503 }
    );
  }

  if (!data?.email) {
    return NextResponse.json(
      {
        error:
          'No account is registered with that phone number yet. Sign in with your email, or create an account and add your number.',
      },
      { status: 404 }
    );
  }

  return NextResponse.json({ email: data.email });
}
