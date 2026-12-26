/** Client helper for saving storefront page content through the admin API. */
export async function saveStorefrontContent(
  slug: string,
  title: string,
  content: unknown
): Promise<void> {
  const res = await fetch('/api/admin/storefront/content', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ slug, title, content }),
    // Lets a save triggered while a tab is closing/navigating still complete.
    keepalive: true,
  });
  const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || `Could not save ${title}.`);
  }
}

export type HomepageEntityTable =
  | 'hero_slides'
  | 'promo_banners'
  | 'testimonials'
  | 'social_posts';

export type HomepageEntityAction = 'create' | 'update' | 'delete';

/**
 * Create, update or delete one homepage collection row (hero slides, promo
 * banner, testimonials, social posts) through the admin API.
 * Returns the created/updated row, or null for deletes.
 */
export async function mutateHomepageEntity<T>(
  table: HomepageEntityTable,
  action: HomepageEntityAction,
  id?: string | null,
  data?: Record<string, unknown>
): Promise<T | null> {
  const res = await fetch('/api/admin/storefront/entities', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ table, action, id: id ?? undefined, data }),
  });
  const body = (await res.json().catch(() => null)) as
    | { ok?: boolean; row?: T; error?: string }
    | null;
  if (!res.ok || !body?.ok) {
    throw new Error(body?.error || 'Could not save this item.');
  }
  return body.row ?? null;
}
