'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { fetchProfileByAuthUserId } from '@/lib/supabase/profiles';
import type { Profile } from '@/types';

interface AuthContextValue {
  user: User | null;
  profile: Profile | null;
  isLoading: boolean;
  isAdmin: boolean;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const requestRef = useRef(0);
  const activeRef = useRef(true);
  // Which auth user the profile currently in state belongs to.
  const profileUserIdRef = useRef<string | null>(null);

  const loadProfile = useCallback(async (nextUser: User): Promise<Profile | null> => {
    if (!isSupabaseConfigured()) return null;
    const supabase = createClient();
    let nextProfile = await fetchProfileByAuthUserId(supabase, nextUser.id);

    // Carry a phone number captured at sign-up over to the profile so the
    // shopper can sign in with it next time (works without a DB trigger).
    const signupPhone = String(nextUser.user_metadata?.phone || '').replace(/\D/g, '');
    if (nextProfile && !nextProfile.phone && signupPhone) {
      try {
        const { error } = await supabase
          .from('profiles')
          .update({ phone: signupPhone, updated_at: new Date().toISOString() })
          .eq('id', nextUser.id);
        if (!error) {
          nextProfile = { ...nextProfile, phone: signupPhone } as Profile;
        }
      } catch {
        // Profile phone sync is best-effort only.
      }
    }

    return nextProfile;
  }, []);

  /**
   * Fetch the profile for an auth user.
   *
   * `showLoader` is only true for the initial session (and when a brand-new
   * account signs in). Background refreshes keep the current profile on
   * screen so loaders never unmount an open editor and discard typed data.
   */
  const applyProfile = useCallback(
    async (nextUser: User, showLoader: boolean) => {
      const requestId = ++requestRef.current;
      if (showLoader) setIsLoading(true);
      try {
        const nextProfile = await loadProfile(nextUser);
        if (!activeRef.current || requestId !== requestRef.current) return;
        if (nextProfile) {
          profileUserIdRef.current = nextUser.id;
          setProfile(nextProfile);
        } else if (profileUserIdRef.current !== nextUser.id) {
          // Initial load found no profile: treat as signed in without admin role.
          setProfile(null);
        }
      } catch {
        // Keep any profile already on screen; a background refresh must never
        // blank out the admin UI.
      } finally {
        if (activeRef.current && requestId === requestRef.current) {
          setIsLoading(false);
        }
      }
    },
    [loadProfile]
  );

  useEffect(() => {
    activeRef.current = true;
    if (!isSupabaseConfigured()) {
      setIsLoading(false);
      return () => {
        activeRef.current = false;
      };
    }

    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!activeRef.current) return;
      const nextUser = session?.user ?? null;

      // Token refreshes happen periodically and whenever the tab regains
      // focus. Never flip isLoading or clear the profile for them, otherwise
      // AdminLayout replaces the page with a spinner and unmounts the open
      // editor, throwing away everything typed into it.
      if (event === 'TOKEN_REFRESHED') {
        if (nextUser) setUser(nextUser);
        return;
      }

      if (!nextUser) {
        requestRef.current += 1;
        profileUserIdRef.current = null;
        setUser(null);
        setProfile(null);
        setIsLoading(false);
        return;
      }

      if (event === 'INITIAL_SESSION') {
        setUser(nextUser);
        // Defer the Supabase query out of the auth callback to avoid deadlocks.
        window.setTimeout(() => {
          if (activeRef.current) void applyProfile(nextUser, true);
        }, 0);
        return;
      }

      if (event === 'SIGNED_IN') {
        // Repeated SIGNED_IN events for the same user (cross-tab or focus
        // recovery) are a no-op so the mounted page is left untouched.
        if (profileUserIdRef.current === nextUser.id) {
          setUser(nextUser);
          return;
        }
        setUser(nextUser);
        setProfile(null);
        window.setTimeout(() => {
          if (activeRef.current) void applyProfile(nextUser, true);
        }, 0);
        return;
      }

      if (event === 'USER_UPDATED') {
        setUser(nextUser);
        window.setTimeout(() => {
          if (activeRef.current) void applyProfile(nextUser, false);
        }, 0);
        return;
      }

      // Unknown / other event: only fetch a profile if we don't have one yet.
      setUser(nextUser);
      if (profileUserIdRef.current !== nextUser.id) {
        window.setTimeout(() => {
          if (activeRef.current) void applyProfile(nextUser, true);
        }, 0);
      }
    });

    return () => {
      activeRef.current = false;
      subscription.unsubscribe();
    };
  }, [applyProfile]);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    const nextProfile = await loadProfile(user);
    if (!activeRef.current) return;
    if (nextProfile) {
      profileUserIdRef.current = user.id;
      setProfile(nextProfile);
    }
  }, [user, loadProfile]);

  const signOut = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    await supabase.auth.signOut();
    requestRef.current += 1;
    profileUserIdRef.current = null;
    setUser(null);
    setProfile(null);
    setIsLoading(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isLoading,
        isAdmin: profile?.role === 'admin',
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
