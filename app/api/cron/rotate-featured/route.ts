import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * Daily Featured rotation (Vercel Cron: 00:00 UTC every day, see vercel.json).
 *
 * Each active Featured product is swapped for another active product in the
 * SAME category when one exists. The database function
 * `rotate_featured_products` also enforces a minimum 23-hour gap, so calling
 * this route more than once a day (or alongside a pg_cron schedule) is a
 * harmless no-op.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const authorization = request.headers.get('authorization') || '';
    if (authorization !== `Bearer ${secret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc('rotate_featured_products');

    if (error) {
      console.error('[cron/rotate-featured]', error.message);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const result =
      data && typeof data === 'object' && !Array.isArray(data)
        ? (data as Record<string, unknown>)
        : { result: data };

    return NextResponse.json(
      { ok: true, ...result },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Featured rotation failed.';
    console.error('[cron/rotate-featured]', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
