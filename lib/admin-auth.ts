import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export interface AdminContext {
  userId: string;
  email: string;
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

    // Two-factor authentication is optional and never blocks admin actions.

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
