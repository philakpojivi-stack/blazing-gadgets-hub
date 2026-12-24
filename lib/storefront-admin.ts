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
