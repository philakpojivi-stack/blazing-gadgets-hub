const PLACEHOLDER_URL = 'https://placeholder.supabase.co';

/**
 * Supabase expects the project base URL (https://<ref>.supabase.co).
 * Copy/pasting from the dashboard API settings often includes a service
 * path such as /rest/v1/ which breaks auth endpoints, so normalize it.
 */
export function normalizeSupabaseUrl(raw?: string): string {
  if (!raw) return PLACEHOLDER_URL;

  let url = raw.trim().replace(/\/+$/, '');
  url = url.replace(/\/(rest|auth|storage|realtime|functions|graphql)\/v1$/i, '');
  url = url.replace(/\/+$/, '');

  return url || PLACEHOLDER_URL;
}

export function isSupabaseEnvConfigured(): boolean {
  const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const key = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();

  return Boolean(key) && url !== PLACEHOLDER_URL && !url.includes('your-project');
}
