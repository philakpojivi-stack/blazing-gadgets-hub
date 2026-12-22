'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { TwoFactorGate } from '@/components/auth/TwoFactorGate';
import { useToast } from '@/context/ToastContext';
import { useAuth } from '@/context/AuthContext';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { fetchProfileByAuthUserId } from '@/lib/supabase/profiles';

export default function AdminLoginPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const { user, isAdmin, isLoading, signOut } = useAuth();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mfaPending, setMfaPending] = useState(false);

  useEffect(() => {
    if (!isLoading && isAdmin && !mfaPending) {
      router.replace('/admin');
    }
  }, [isAdmin, isLoading, router, mfaPending]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!isSupabaseConfigured()) {
      const message =
        'Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local and restart the server.';
      setErrorMessage(message);
      showToast(message, 'error');
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const cleanEmail = email.trim().toLowerCase();

    try {
      if (mode === 'signin') {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (error) {
          const message =
            /invalid login credentials/i.test(error.message)
              ? 'Incorrect email or password.'
              : /email not confirmed/i.test(error.message)
              ? 'This email has not been confirmed yet. Check your inbox or ask an admin to recreate the account.'
              : error.message;
          throw new Error(message);
        }

        if (!data.user) {
          throw new Error('Sign in failed. Please try again.');
        }

        const profileData = await fetchProfileByAuthUserId(supabase, data.user.id);

        if (profileData?.role !== 'admin') {
          await supabase.auth.signOut();
          throw new Error('This account does not have admin access.');
        }

        const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (aal?.currentLevel !== 'aal2') {
          // Every new admin login must pass two-factor verification (or enroll).
          setMfaPending(true);
          return;
        }

        showToast('Signed in as admin', 'success');
        // Hard navigation makes sure the auth provider reloads the session
        // and profile before the admin guard runs.
        window.location.assign('/admin');
        return;
      }

      // Create admin account through the server so it is auto-confirmed.
      const response = await fetch('/api/admin/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fullName: fullName.trim(), email: cleanEmail, password }),
      });

      let result: { error?: string; success?: boolean } = {};
      try {
        result = await response.json();
      } catch {
        result = {};
      }

      if (!response.ok) {
        throw new Error(result.error || 'Could not create admin account.');
      }

      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (signInError || !signInData?.session) {
        showToast('Admin account created. Please sign in.', 'success');
        setMode('signin');
        return;
      }

      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal?.currentLevel !== 'aal2') {
        setMfaPending(true);
        return;
      }

      showToast('Admin account created', 'success');
      window.location.assign('/admin');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Authentication failed.';
      setErrorMessage(message);
      showToast(message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleMfaSignOut = async () => {
    await signOut();
    setMfaPending(false);
    setPassword('');
    setErrorMessage(null);
    showToast('Signed out', 'info');
  };

  if (mfaPending) {
    return (
      <div className="min-h-screen bg-admin-content flex items-center justify-center px-6 py-16">
        <TwoFactorGate
          accountEmail={email.trim().toLowerCase()}
          wrapperClassName="w-full flex justify-center"
          onVerified={() => {
            showToast('Two-factor verification complete', 'success');
            window.location.assign('/admin');
          }}
          onSignOut={handleMfaSignOut}
        />
      </div>
    );
  }

  if (!isLoading && isAdmin) {
    return (
      <div className="min-h-screen bg-admin-content flex items-center justify-center">
        <div className="w-12 h-12 rounded-full border-2 border-royal_purple border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-admin-content flex items-center justify-center px-6 py-16">
      <div className="w-full max-w-md space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-[13px] text-text-secondary hover:text-text-primary transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to storefront
        </Link>

        <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-8 space-y-6">
          <div className="text-center space-y-2">
            <div className="mx-auto w-11 h-11 rounded-xl bg-royal_purple/10 text-royal_purple flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <p className="text-[12px] uppercase tracking-[0.1em] text-text-secondary pt-2">
              Blazing Gadgets Hub Admin
            </p>
            <h1 className="font-display text-[32px] text-text-primary">
              {mode === 'signin' ? 'Admin Sign In' : 'Create Admin Account'}
            </h1>
          </div>

          {user && !isAdmin && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 text-[13px] text-amber-900 space-y-2">
              <p>
                You are signed in as <span className="font-medium">{user.email}</span>, which is not
                an admin account.
              </p>
              <button
                type="button"
                onClick={async () => {
                  await signOut();
                  showToast('Signed out', 'info');
                }}
                className="text-[13px] font-medium text-royal_purple hover:underline cursor-pointer"
              >
                Sign out to use another account
              </button>
            </div>
          )}

          {/* Tab Toggle */}
          <div className="grid grid-cols-2 p-1 bg-background-secondary rounded-lg relative">
            {(['signin', 'signup'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setMode(tab);
                  setErrorMessage(null);
                }}
                className={`relative z-10 py-2 text-[14px] font-medium transition-colors cursor-pointer ${
                  mode === tab ? 'text-text-primary' : 'text-text-secondary'
                }`}
              >
                {mode === tab && (
                  <motion.div
                    layoutId="admin-auth-tab"
                    className="absolute inset-0 bg-white rounded-md shadow-sm -z-10"
                  />
                )}
                {tab === 'signin' ? 'Sign In' : 'Create Account'}
              </button>
            ))}
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg bg-red-50 border border-red-200 p-3 text-[13px] text-destructive"
            >
              {errorMessage}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <Input
                label="Full Name"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            )}
            <Input
              label="Email Address"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="Password"
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Button type="submit" variant="primary" isLoading={loading} className="w-full h-12">
              {mode === 'signin' ? 'Sign In' : 'Create Admin Account'}
            </Button>
          </form>

          {mode === 'signup' && (
            <p className="text-[12px] leading-relaxed text-text-secondary">
              Admin access is controlled by the{' '}
              <code className="px-1 py-0.5 rounded bg-background-secondary text-text-primary">
                admin_allowlist
              </code>{' '}
              table in Supabase Table Editor. Add your email and full name there first, then use
              the same email here to create the account. Signed-in admins can create additional
              admins from the Customers page.
            </p>
          )}
        </div>

        <p className="text-center text-[13px] text-text-secondary">
          Customer account?{' '}
          <Link href="/account/login" className="text-royal_purple hover:underline font-medium">
            Sign in here
          </Link>
        </p>
      </div>
    </div>
  );
}
