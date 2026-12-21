import type { MetadataRoute } from 'next';
import { DEFAULT_SEO_SETTINGS, getSeoSettings } from '@/lib/data';

function parseRobotsTxt(
  robotsTxt: string
): Array<{ userAgent: string; allow: string[]; disallow: string[] }> {
  const groups: Array<{ userAgent: string; allow: string[]; disallow: string[] }> = [];
 	let current: { userAgent: string; allow: string[]; disallow: string[] } | null = null;
 	for (const rawLine of robotsTxt.split(/\r?\n/)) {
    const line = rawLine.trim();
   	if (!line || line.startsWith('#')) continue;
   	const idx = line.indexOf(':');
   	if (idx === -1) continue;
   	const key = line.slice(0, idx).trim().toLowerCase();
   	const value = line.slice(idx + 1).trim();
   	if (key === 'user-agent') {
   		current = { userAgent: value || '*', allow: [], disallow: [] };
   		groups.push(current);
   	} else if (key === 'allow' && current && value) {
   		current.allow.push(value);
   	} else if (key === 'disallow' && current && value) {
   		current.disallow.push(value);
   	}
  }
  return groups.filter((g) => g.allow.length > 0 || g.disallow.length > 0);
}

export default async function robots(): Promise<MetadataRoute.Robots> {
  const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://blazinggadgetshub.com.ng').replace(
    /\/+$/,
    ''
  );
  const seo = await getSeoSettings();
  const rules = parseRobotsTxt(seo.robots_txt || DEFAULT_SEO_SETTINGS.robots_txt);
  return {
    rules:
      rules.length > 0
        ? rules
        : [
            {
              userAgent: '*',
              allow: '/',
              disallow: ['/admin/', '/api/', '/account/', '/cart', '/checkout', '/order-confirmation/', '/order-lookup'],
            },
          ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
