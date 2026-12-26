import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { logAdminActivity, requireAdmin } from '@/lib/admin-auth';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type EntityTable = 'hero_slides' | 'promo_banners' | 'testimonials' | 'social_posts';
type EntityAction = 'create' | 'update' | 'delete';
type FieldKind = 'string' | 'nullable-string' | 'number' | 'boolean' | 'datetime';

/**
 * Allowlist of editable columns per homepage collection. The visual builder
 * and the classic Homepage editor manage these rows; anything outside this
 * map is rejected so arbitrary columns/tables can never be written.
 */
const TABLE_FIELDS: Record<EntityTable, Record<string, FieldKind>> = {
  hero_slides: {
    image_url: 'string',
    image_alt: 'nullable-string',
    eyebrow: 'nullable-string',
    heading: 'string',
    subheading: 'nullable-string',
    cta_text: 'string',
    cta_link: 'string',
    secondary_cta_text: 'nullable-string',
    secondary_cta_link: 'nullable-string',
    sort_order: 'number',
    is_active: 'boolean',
  },
  promo_banners: {
    image_url: 'nullable-string',
    title: 'string',
    subtitle: 'nullable-string',
    cta_text: 'nullable-string',
    cta_link: 'nullable-string',
    start_date: 'datetime',
    end_date: 'datetime',
    is_active: 'boolean',
  },
  testimonials: {
    author_name: 'string',
    author_role: 'nullable-string',
    quote: 'string',
    rating: 'number',
    avatar_url: 'nullable-string',
    is_active: 'boolean',
  },
  social_posts: {
    image_url: 'string',
    caption: 'nullable-string',
    link_url: 'nullable-string',
    sort_order: 'number',
    is_active: 'boolean',
  },
};

const REQUIRED_ON_CREATE: Record<EntityTable, string[]> = {
  hero_slides: ['heading', 'image_url'],
  promo_banners: ['title'],
  testimonials: ['author_name', 'quote'],
  social_posts: ['image_url'],
};

function isEntityTable(value: unknown): value is EntityTable {
  return typeof value === 'string' && value in TABLE_FIELDS;
}

function isEntityAction(value: unknown): value is EntityAction {
  return value === 'create' || value === 'update' || value === 'delete';
}

function coerceValue(
  kind: FieldKind,
  value: unknown
): { ok: true; value: unknown } | { ok: false; error: string } {
  if (kind === 'boolean') return { ok: true, value: Boolean(value) };
  if (kind === 'number') {
    const num = Number(value);
    return { ok: true, value: Number.isFinite(num) ? num : 0 };
  }
  if (kind === 'datetime') {
    if (value === null || value === undefined || value === '') {
      return { ok: true, value: null };
    }
    const date = new Date(String(value));
    if (Number.isNaN(date.getTime())) return { ok: false, error: 'Invalid date value.' };
    return { ok: true, value: date.toISOString() };
  }
  if (typeof value !== 'string' && typeof value !== 'number') {
    return { ok: false, error: 'Value must be text.' };
  }
  const text = String(value).trim();
  if (kind === 'nullable-string') {
    return { ok: true, value: text.length > 0 ? text : null };
  }
  return { ok: true, value: text };
}

function buildPayload(
  table: EntityTable,
  raw: unknown
): { ok: true; payload: Record<string, unknown> } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Data must be a JSON object.' };
  }
  const fields = TABLE_FIELDS[table];
  const payload: Record<string, unknown> = {};
  for (const [key, kind] of Object.entries(fields)) {
    if (!(key in (raw as Record<string, unknown>))) continue;
    const coerced = coerceValue(kind, (raw as Record<string, unknown>)[key]);
    if (!coerced.ok) return coerced;
    payload[key] = coerced.value;
  }
  return { ok: true, payload };
}

/**
 * POST /api/admin/storefront/entities
 * Create, update or delete one homepage collection row (hero slides, promo
 * banner, testimonials, social posts) from the visual builder.
 */
export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  let body: {
    table?: unknown;
    action?: unknown;
    id?: unknown;
    data?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  if (!isEntityTable(body.table)) {
    return NextResponse.json({ error: 'Unsupported collection.' }, { status: 400 });
  }
  if (!isEntityAction(body.action)) {
    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
  }

  const table = body.table;
  const action = body.action;
  const id = typeof body.id === 'string' ? body.id.trim() : '';
  const admin = createAdminClient();

  if (action === 'delete') {
    if (!id) return NextResponse.json({ error: 'A row id is required.' }, { status: 400 });
    const { error } = await admin.from(table).delete().eq('id', id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await logAdminActivity(auth.admin.userId, `homepage.entity.delete`, table, id, { table });
    try {
      revalidatePath('/', 'layout');
    } catch {
      // Revalidation is best-effort.
    }
    return NextResponse.json({ ok: true });
  }

  const built = buildPayload(table, body.data ?? {});
  if (!built.ok) return NextResponse.json({ error: built.error }, { status: 400 });
  const payload = built.payload;

  if (action === 'create') {
    for (const key of REQUIRED_ON_CREATE[table]) {
      const value = payload[key];
      if (typeof value !== 'string' || value.length === 0) {
        return NextResponse.json(
          { error: `${key.replace(/_/g, ' ')} is required.` },
          { status: 400 }
        );
      }
    }
    const { data: row, error } = await admin.from(table).insert(payload).select('*').single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await logAdminActivity(auth.admin.userId, 'homepage.entity.create', table, row?.id ?? null, {
      table,
    });
    try {
      revalidatePath('/', 'layout');
    } catch {
      // Revalidation is best-effort.
    }
    return NextResponse.json({ ok: true, row });
  }

  // update
  if (!id) return NextResponse.json({ error: 'A row id is required.' }, { status: 400 });
  if (Object.keys(payload).length === 0) {
    return NextResponse.json({ error: 'Nothing to update.' }, { status: 400 });
  }
  for (const key of REQUIRED_ON_CREATE[table]) {
    if (key in payload && (typeof payload[key] !== 'string' || !(payload[key] as string))) {
      return NextResponse.json({ error: `${key.replace(/_/g, ' ')} is required.` }, { status: 400 });
    }
  }
  const { data: row, error } = await admin
    .from(table)
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  await logAdminActivity(auth.admin.userId, 'homepage.entity.update', table, id, { table });
  try {
    revalidatePath('/', 'layout');
  } catch {
    // Revalidation is best-effort.
  }
  return NextResponse.json({ ok: true, row });
}
