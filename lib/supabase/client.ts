import { createBrowserClient } from '@supabase/ssr';
import { isSupabaseEnvConfigured, normalizeSupabaseUrl } from './config';

const supabaseUrl = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-anon-key';

export function isSupabaseConfigured(): boolean {
  return isSupabaseEnvConfigured();
}

export function createClient() {
  return createBrowserClient(supabaseUrl, supabaseAnonKey);
}
