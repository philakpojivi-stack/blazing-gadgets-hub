import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireAdmin, logAdminActivity } from '@/lib/admin-auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { buildSiteSettingsPayload, validateSiteSettings } from '@/lib/admin-settings';
import type { SiteSettings } from '@/types';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * POST /api/admin/settings
 * Updates the single site_settings row (or inserts it when missing) using the
 * service role after requireAdmin(), so manual Save and autosave always persist.
 */
export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  let body: { settings?: Partial<SiteSettings> };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const input =
    body.settings && typeof body.settings === 'object'
      ? (body.settings as Partial<SiteSettings>)
      : {};
  const validationError = validateSiteSettings(input);
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  const payload = buildSiteSettingsPayload(input);
  const admin = createAdminClient();

  const { data: existing, error: findError } = await admin
    .from('site_settings')
    .select('id')
    .limit(1)
    .maybeSingle();
  if (findError) {
    return NextResponse.json({ error: findError.message }, { status: 500 });
  }

  let saved: unknown = null;
  if (existing?.id) {
    const { data, error } = await admin
      .from('site_settings')
      .update({ ...payload, updated_at: new Date().toISOString() })
      .eq('id', existing.id)
      .select('*')
      .maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    saved = data;
  }
  if (!saved) {
    const { data, error } = await admin
      .from('site_settings')
      .insert(payload)
      .select('*')
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    saved = data;
  }

  await logAdminActivity(auth.admin.userId, 'settings.update', 'site_settings', existing?.id ?? null, {
    autosave: true,
  });

  try {
    revalidatePath('/', 'layout');
  } catch {
    // Best-effort; the storefront reads settings dynamically.
  }

  return NextResponse.json({ ok: true, settings: saved });
}
