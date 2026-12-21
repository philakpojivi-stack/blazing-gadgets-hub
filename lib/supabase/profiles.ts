import type { SupabaseClient } from '@supabase/supabase-js';
import type { Profile } from '@/types';

/**
 * Fetch a profile for an auth user.
 *
 * A standalone Ecommerce install uses `profiles.id` as the auth user id,
 * while the shared WACRM schema links through `profiles.user_id`. Try `id`
 * first and fall back to `user_id` so either schema works.
 */
export async function fetchProfileByAuthUserId(
  supabase: SupabaseClient,
  authUserId: string
): Promise<Profile | null> {
  const byId = await supabase
    .from('profiles')
    .select('*')
    .eq('id', authUserId)
    .maybeSingle();

  if (!byId.error && byId.data) {
    return byId.data as Profile;
  }

  const byUserId = await supabase
    .from('profiles')
    .select('*')
    .eq('user_id', authUserId)
    .maybeSingle();

  if (!byUserId.error && byUserId.data) {
    return byUserId.data as Profile;
  }

  return null;
}
