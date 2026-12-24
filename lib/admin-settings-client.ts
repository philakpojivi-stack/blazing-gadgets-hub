import type { SeoSettings, SiteSettings } from '@/types';

/** Client helper: save site settings through the service-role admin API. */
export async function saveSiteSettings(settings: Partial<SiteSettings>): Promise<void> {
  const res = await fetch('/api/admin/settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ settings }),
    keepalive: true,
  });
  const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Could not save site settings.');
  }
}

/** Client helper: save SEO settings through the service-role admin API. */
export async function saveSeoSettings(settings: Partial<SeoSettings>): Promise<void> {
  const res = await fetch('/api/admin/seo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ settings }),
    keepalive: true,
  });
  const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Could not save SEO settings.');
  }
}
