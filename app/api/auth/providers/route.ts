import { NextResponse } from 'next/server';
import { isSupabaseEnvConfigured, normalizeSupabaseUrl } from '@/lib/supabase/config';

export const dynamic = 'force-dynamic';

/**
 * Returns which auth providers are actually enabled on the Supabase project.
 * The login UI uses this to avoid showing providers that would fail with
 * "Unsupported provider: provider is not enabled".
 */
export async function GET() {
  if (!isSupabaseEnvConfigured()) {
    return NextResponse.json({ email: true, google: false, configured: false });
  }

  const supabaseUrl = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();

  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/settings`, {
      headers: {
        apikey: anonKey,
        Authorization: `Bearer ${anonKey}`,
      },
      cache: 'no-store',
    });

    if (!response.ok) {
      return NextResponse.json({ email: true, google: false, configured: true });
    }

    const settings = (await response.json()) as {
      external?: Record<string, boolean>;
      disable_signup?: boolean;
    };

    return NextResponse.json({
      email: settings.external?.email !== false,
      google: settings.external?.google === true,
      signupEnabled: settings.disable_signup !== true,
      configured: true,
    });
  } catch {
    return NextResponse.json({ email: true, google: false, configured: true });
  }
}
