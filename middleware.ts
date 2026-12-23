import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { isSupabaseEnvConfigured, normalizeSupabaseUrl } from '@/lib/supabase/config';

/**
 * Server-side gate for protected customer and admin areas.
 *
 * Only authentication is enforced here. Two-factor authentication is an
 * optional, self-service extra layer (see TwoFactorSettings in the account
 * page) and is deliberately NOT required at login.
 */
const PUBLIC_PAGES = ['/admin/login', '/account/login', '/account/reset-password'];

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isApi = pathname.startsWith('/api/');

  if (!isSupabaseEnvConfigured()) return NextResponse.next();

  if (!isApi && PUBLIC_PAGES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.next();
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL),
    (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim(),
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (session?.access_token) {
    return supabaseResponse;
  }

  if (isApi) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const loginPath = pathname.startsWith('/admin') ? '/admin/login' : '/account/login';
  const url = request.nextUrl.clone();
  url.pathname = loginPath;
  url.search = '';
  url.searchParams.set('next', `${pathname}${search}`);
  const res = NextResponse.redirect(url);
  supabaseResponse.cookies.getAll().forEach((cookie) => res.cookies.set(cookie));
  return res;
}

export const config = {
  matcher: ['/admin/:path*', '/account/:path*', '/api/admin/:path*'],
};
