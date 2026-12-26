/**
 * Helpers for the optional source/listing link stored on imported products.
 * The link is for admin reference only (inventory + exports), never storefront.
 */
export function normalizeSourceUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(trimmed)
    ? trimmed
    : `https://${trimmed.replace(/^\/+/, '')}`;
  const url = new URL(candidate);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Source link must start with http:// or https://.');
  }
  return url.toString();
}

export function isValidSourceUrl(raw: string): boolean {
  if (!raw.trim()) return true;
  try {
    normalizeSourceUrl(raw);
    return true;
  } catch {
    return false;
  }
}

/** Returns a safe absolute http(s) URL, or null when the value is blank/invalid. */
export function safeSourceUrl(raw: string | null | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  try {
    return normalizeSourceUrl(raw);
  } catch {
    return null;
  }
}

/** Friendly store label derived from a source URL hostname. */
export function sourceStoreLabel(raw: string | null | undefined): string {
  const safe = safeSourceUrl(raw);
  if (!safe) return 'Source link';
  let host = '';
  try {
    host = new URL(safe).hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return 'Source link';
  }
  if (host === 'jumia.com.ng' || host.endsWith('.jumia.com.ng')) return 'Jumia';
  if (host === 'jumia.com' || host.endsWith('.jumia.com')) return 'Jumia';
  if (host === 'airtel.com.ng' || host.endsWith('.airtel.com.ng')) return 'Airtel eShop';
  if (host === 'mtn.ng' || host.endsWith('.mtn.ng')) return 'MTN eShop';
  return host;
}
