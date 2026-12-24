import { NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSupabaseEnvConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

interface ProfileRow {
  id: string;
  role: string;
  email?: string | null;
}

interface Requester {
  userId: string;
  profile: ProfileRow | null;
}

async function findProfileRow(admin: SupabaseClient, authUserId: string): Promise<ProfileRow | null> {
  const byId = await admin
    .from('profiles')
    .select('id, role, email')
    .eq('id', authUserId)
    .maybeSingle();

  if (!byId.error && byId.data) {
    return byId.data as ProfileRow;
  }

  const byUserId = await admin
    .from('profiles')
    .select('id, role, email')
    .eq('user_id', authUserId)
    .maybeSingle();

  if (!byUserId.error && byUserId.data) {
    return byUserId.data as ProfileRow;
  }

  return null;
}

async function findRequester(
  request: Request,
  admin: SupabaseClient
): Promise<Requester | null> {
  // Bearer token from client-side admin requests.
  const authHeader = request.headers.get('authorization') || '';
  const token = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';

  if (token) {
    const { data, error } = await admin.auth.getUser(token);
    if (!error && data.user) {
      const profile = await findProfileRow(admin, data.user.id);
      return { userId: data.user.id, profile };
    }
  }

  // Otherwise fall back to the browser session cookie.
  try {
    const supabase = createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const profile = await findProfileRow(admin, user.id);
      return { userId: user.id, profile };
    }
  } catch {
    // No server-readable session cookie.
  }

  return null;
}

async function findAllowlistRow(
  admin: SupabaseClient,
  email: string
): Promise<{ email: string } | null> {
  const { data, error } = await admin
    .from('admin_allowlist')
    .select('email')
    .eq('email', email)
    .maybeSingle();

  if (error) {
    throw new Error(
      /does not exist|schema cache/i.test(error.message)
        ? 'The admin_allowlist table is missing. Run supabase/migrations/003_admin_allowlist.sql in the Supabase SQL Editor, then try again.'
        : `Could not verify the admin allowlist: ${error.message}`
    );
  }

  return (data as { email: string } | null) ?? null;
}

async function cleanupCreatedUser(admin: SupabaseClient, authUserId: string) {
  // On the shared WACRM schema every auth user owns an account row whose FK
  // to auth.users uses ON DELETE RESTRICT, so remove it before deleting the
  // auth user. Ignore errors on standalone installs without an accounts table.
  try {
    await admin.from('accounts').delete().eq('owner_user_id', authUserId);
  } catch {
    // Ignore: standalone installs have no accounts table.
  }
  await admin.auth.admin.deleteUser(authUserId).catch(() => undefined);
}

/**
 * Create an admin account (auto-confirmed).
 *
 * Allowed when:
 *  - The caller is already signed in as an admin, or
 *  - The submitted email is already present in `public.admin_allowlist`
 *    (managed from Supabase Table Editor).
 *
 * When an existing admin creates another admin, the new email is added to
 * `admin_allowlist` so future admin access stays governed by that table.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      fullName?: unknown;
      email?: unknown;
      password?: unknown;
    };

    const fullName = String(body.fullName ?? '').trim();
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');

    if (!fullName) {
      return NextResponse.json({ error: 'Full name is required.' }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters long.' },
        { status: 400 }
      );
    }

    const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    if (!isSupabaseEnvConfigured() || !serviceRoleKey || serviceRoleKey.includes('placeholder')) {
      return NextResponse.json(
        { error: 'Supabase admin credentials are not configured in .env.local.' },
        { status: 500 }
      );
    }

    const admin = createAdminClient();
    const requester = await findRequester(request, admin);
    const requesterIsAdmin = requester?.profile?.role === 'admin';

    // Check if any admin already exists so first-time setup works out of the box.
    const { count: existingAdminCount } = await admin
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'admin');
    const isFirstAdminBootstrap = (existingAdminCount ?? 0) === 0;

    if (!requesterIsAdmin && !isFirstAdminBootstrap) {
      const allowlisted = await findAllowlistRow(admin, email).catch(() => null);
      if (!allowlisted) {
        return NextResponse.json(
          {
            error:
              'This email is not authorized to create an admin account. Add the admin email in Supabase Table Editor (admin_allowlist), or sign in as an existing admin to create additional admins.',
          },
          { status: 403 }
        );
      }
    }

    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });

    if (createError || !created.user) {
      const message = createError?.message || 'Failed to create account.';
      const friendly = /already.*(registered|exists)/i.test(message)
        ? 'An account with this email already exists. Try signing in instead.'
        : message;
      return NextResponse.json({ error: friendly }, { status: 400 });
    }

    // Ensure profile row exists even if the auth trigger has not been installed yet.
    let profileRow = await findProfileRow(admin, created.user.id);
    if (!profileRow) {
      const { data: insertedProfile, error: insertProfileError } = await admin
        .from('profiles')
        .upsert(
          {
            id: created.user.id,
            email,
            full_name: fullName,
            role: 'admin',
          },
          { onConflict: 'id' }
        )
        .select('id, role, email')
        .single();

      if (insertProfileError || !insertedProfile) {
        await cleanupCreatedUser(admin, created.user.id);
        return NextResponse.json(
          {
            error:
              insertProfileError?.message ||
              'Could not create admin profile in Supabase. Verify your profiles table and SUPABASE_SERVICE_ROLE_KEY.',
          },
          { status: 500 }
        );
      }
      profileRow = insertedProfile as ProfileRow;
    }

    let createdAllowlistRow = false;
    try {
      // Keep admin_allowlist in sync when bootstrapping or when an admin creates another admin.
      if (requesterIsAdmin || isFirstAdminBootstrap) {
        try {
          const existing = await findAllowlistRow(admin, email);
          const { error: allowlistError } = await admin.from('admin_allowlist').upsert(
            {
              email,
              full_name: fullName,
              created_by: requester?.userId ?? created.user.id,
            },
            { onConflict: 'email' }
          );
          if (!allowlistError) {
            createdAllowlistRow = !existing;
          }
        } catch {
          // Ignore if admin_allowlist table is not created yet.
        }
      }

      const { error: profileError } = await admin
        .from('profiles')
        .update({ role: 'admin', full_name: fullName })
        .eq('id', profileRow.id);

      if (profileError) {
        throw new Error(`Failed to grant admin access: ${profileError.message}`);
      }
    } catch (grantError) {
      if (createdAllowlistRow) {
        await admin.from('admin_allowlist').delete().eq('email', email);
      }
      await cleanupCreatedUser(admin, created.user.id);
      return NextResponse.json(
        {
          error:
            grantError instanceof Error
              ? grantError.message
              : 'Failed to grant admin access.',
        },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unexpected error creating account.' },
      { status: 500 }
    );
  }
}
