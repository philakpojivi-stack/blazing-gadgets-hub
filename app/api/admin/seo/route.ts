import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireAdmin, logAdminActivity } from '@/lib/admin-auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { buildSeoSettingsPayload, validateSeoSettings } from '@/lib/admin-settings';
import type { SeoSettings } from '@/types';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * POST /api/admin/seo
 * Updates the single seo_settings row (or inserts it when missing) using the
 * service role after requireAdmin(), so manual Save and autosave always persist.
 */
export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  let body: { settings?: Partial<SeoSettings> };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const input =
    body.settings && typeof body.settings === 'object'
      ? (body.settings as Partial<SeoSettings>)
      : {};
  const validationError = validateSeoSettings(input);
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  const payload = buildSeoSettingsPayload(input);
  const admin = createAdminClient();

  const { data: existing, error: findError } = await admin
    .from('seo_settings')
    .select('id')
    .limit(1)
    .maybeSingle();
  if (findError) {
    return NextResponse.json({ error: findError.message }, { status: 500 });
  }

  let saved: unknown = null;
  if (existing?.id) {
    const { data, error } = await admin
      .from('seo_settings')
      .update(payload)
      .eq('id', existing.id)
      .select('*')
      .maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    saved = data;
  }
  if (!saved) {
    const { data, error } = await admin
      .from('seo_settings')
      .insert(payload)
      .select('*')
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    saved = data;
  }

  await logAdminActivity(auth.admin.userId, 'seo.update', 'seo_settings', existing?.id ?? null, {
    autosave: true,
  });

  try {
    revalidatePath('/', 'layout');
  } catch {
    // Best-effort; storefront metadata reads seo_settings dynamically.
  }

  return NextResponse.json({ ok: true, settings: saved });
}
