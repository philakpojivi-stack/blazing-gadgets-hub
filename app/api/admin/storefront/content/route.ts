import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { requireAdmin, logAdminActivity } from '@/lib/admin-auth';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * POST /api/admin/storefront/content
 * Upserts one storefront `page_content` row (homepage copy, shop/product/cart/
 * checkout/order copy, about/faq/contact/policies, navigation, footer).
 *
 * Runs with the service role after requireAdmin(), so autosave and manual Save
 * work consistently and never depend on browser RLS or a fresh client token.
 */
export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  let body: { slug?: unknown; title?: unknown; content?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
  if (!/^[a-z0-9-]{1,64}$/.test(slug)) {
    return NextResponse.json({ error: 'A valid content slug is required.' }, { status: 400 });
  }

  if (body.content === null || typeof body.content !== 'object') {
    return NextResponse.json({ error: 'Content must be a JSON object.' }, { status: 400 });
  }

  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 160) : slug;
  const content = body.content as Record<string, unknown>;

  const admin = createAdminClient();
  const { error } = await admin.from('page_content').upsert(
    {
      slug,
      title: title || slug,
      content,
      is_published: true,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'slug' }
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await logAdminActivity(auth.admin.userId, 'storefront.content.update', 'page_content', slug, {
    slug,
  });

  // Storefront pages are rendered dynamically, but revalidate the layout tree
  // so any cached segment is refreshed immediately as well.
  try {
    revalidatePath('/', 'layout');
  } catch {
    // Revalidation is best-effort; dynamic pages already read fresh data.
  }

  return NextResponse.json({ ok: true, slug });
}
