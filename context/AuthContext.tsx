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

  const loadProfile = useCallback(async (userId: string): Promise<Profile | null> => {
    if (!isSupabaseConfigured()) return null;
    const supabase = createClient();
    return fetchProfileByAuthUserId(supabase, userId);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    const nextProfile = await loadProfile(user.id);
    setProfile(nextProfile);
  }, [user, loadProfile]);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setIsLoading(false);
      return;
    }

    const supabase = createClient();
    let active = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      const requestId = ++requestRef.current;

      // Update the user immediately so route guards don't see a stale session.
      setUser(nextUser);

      if (!nextUser) {
        setProfile(null);
        setIsLoading(false);
        return;
      }

      // Keep loading true until the profile is available so protected layouts
      // never see an authenticated user with a null profile.
      setIsLoading(true);

      // Defer the Supabase query out of the auth callback to avoid deadlocks.
      setTimeout(() => {
        if (!active || requestId !== requestRef.current) return;
        void loadProfile(nextUser.id).then(async (nextProfile) => {
          if (!active || requestId !== requestRef.current) return;

          // Carry a phone number captured at sign-up over to the profile so the
          // shopper can sign in with it next time (works without a DB trigger).
          const signupPhone = String(nextUser.user_metadata?.phone || '').replace(/\D/g, '');
          if (nextProfile && !nextProfile.phone && signupPhone) {
            const supabaseClient = createClient();
            const { error } = await supabaseClient
              .from('profiles')
              .update({ phone: signupPhone, updated_at: new Date().toISOString() })
              .eq('id', nextUser.id);
            if (!error) {
              nextProfile = { ...nextProfile, phone: signupPhone } as typeof nextProfile;
            }
          }

          if (!active || requestId !== requestRef.current) return;
          setProfile(nextProfile);
          setIsLoading(false);
        });
      }, 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signOut = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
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
