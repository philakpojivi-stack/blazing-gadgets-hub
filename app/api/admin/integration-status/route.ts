import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { getEmailProvider, isEmailConfigured } from '@/lib/email';
import {
  isFlutterwaveConfigured,
  isPaystackConfigured,
} from '@/lib/payments';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  return NextResponse.json({
    paystackConfigured: isPaystackConfigured(),
    flutterwaveConfigured: isFlutterwaveConfigured(),
    flutterwaveWebhookHashConfigured: Boolean(
      (process.env.FLUTTERWAVE_WEBHOOK_HASH || '').trim()
    ),
    siteUrlConfigured: Boolean((process.env.NEXT_PUBLIC_SITE_URL || '').trim()),
    emailConfigured: isEmailConfigured(),
    emailProvider: getEmailProvider(),
  });
}
