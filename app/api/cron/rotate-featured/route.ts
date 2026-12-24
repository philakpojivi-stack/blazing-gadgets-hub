import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';
export const runtime = 'nodejs';

/** Never let a cron response be cached or replayed by a CDN/browser. */
const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
};

/**
 * Daily Featured rotation (Vercel Cron: 00:00 UTC every day, see vercel.json).
 *
 * Each active Featured product is swapped for another active product in the
 * SAME category when one exists. The database function
 * `rotate_featured_products` enforces a minimum 23-hour gap, so calling this
 * route more than once a day (or alongside the pg_cron schedule) is a
 * harmless no-op.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const authorization = request.headers.get('authorization') || '';
    if (authorization !== `Bearer ${secret}`) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }
  }

  const checkedAt = new Date().toISOString();

  try {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc('rotate_featured_products');

    if (error) {
      console.error('[cron/rotate-featured]', error.message);
      return NextResponse.json(
        { error: error.message, checked_at: checkedAt },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    const result =
      data && typeof data === 'object' && !Array.isArray(data)
        ? (data as Record<string, unknown>)
        : { result: data };

    return NextResponse.json(
      { ok: true, checked_at: checkedAt, ...result },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Featured rotation failed.';
    console.error('[cron/rotate-featured]', message);
    return NextResponse.json(
      { error: message, checked_at: checkedAt },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
