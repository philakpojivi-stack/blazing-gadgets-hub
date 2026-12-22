import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export interface AdminContext {
  userId: string;
  email: string;
}

/**
 * Reads the `aal` claim from a Supabase access token. The token comes from the
 * server-verified Supabase session cookie; we only use the claim as an extra
 * gate on top of getUser() validation.
 */
function getTokenAal(accessToken?: string | null): string | null {
  if (!accessToken) return null;
  try {
    const part = accessToken.split('.')[1];
    if (!part) return null;
    const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(Buffer.from(padded, 'base64').toString('utf8')) as {
      aal?: unknown;
    };
    return typeof payload.aal === 'string' ? payload.aal : null;
  } catch {
    return null;
  }
}

/**
 * Verifies the request comes from an authenticated admin (profile role = admin)
 * who has completed two-factor verification (AAL2).
 * Returns either the admin context or a ready-to-return error response.
 */
export async function requireAdmin(): Promise<
  { ok: true; admin: AdminContext } | { ok: false; response: NextResponse }
> {
  try {
    const supabase = createServerSupabaseClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user) {
      return {
        ok: false,
        response: NextResponse.json({ error: 'Authentication required.' }, { status: 401 }),
      };
    }

    const admin = createAdminClient();
    const { data: profile } = await admin
      .from('profiles')
      .select('id, role, email')
      .eq('id', user.id)
      .maybeSingle();

    if (!profile || profile.role !== 'admin') {
      return {
        ok: false,
        response: NextResponse.json({ error: 'Admin access required.' }, { status: 403 }),
      };
    }

    const {
      data: { session },
    } = await supabase.auth.getSession();
    const aal = getTokenAal(session?.access_token);
    if (aal !== 'aal2') {
      return {
        ok: false,
        response: NextResponse.json(
          {
            error:
              'Two-factor verification required. Verify with your authenticator app to continue.',
            code: 'MFA_REQUIRED',
          },
          { status: 403 }
        ),
      };
    }

    return {
      ok: true,
      admin: { userId: user.id, email: (profile.email as string) || user.email || '' },
    };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Authentication required.' }, { status: 401 }),
    };
  }
}

export async function logAdminActivity(
  adminId: string,
  action: string,
  entityType: string,
  entityId: string | null,
  details: Record<string, unknown> = {}
): Promise<void> {
  try {
    const admin = createAdminClient();
    await admin.from('admin_activity_logs').insert({
      admin_id: adminId,
      action,
      entity_type: entityType,
      entity_id: entityId,
      details,
    });
  } catch {
    // Activity logging must never block the primary admin action.
  }
}
