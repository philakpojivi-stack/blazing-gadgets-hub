'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Lock, Mail, Phone, User } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/context/ToastContext';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { looksLikePhone, phoneDigits } from '@/lib/utils';

type Mode = 'signin' | 'signup' | 'forgot';

export default function AccountLoginPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [mode, setMode] = useState<Mode>('signin');
  const [fullName, setFullName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [providersLoaded, setProvidersLoaded] = useState(false);
  const [nextPath, setNextPath] = useState('/account');
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'signup') setMode('signup');
    const err = params.get('error');
    if (err === 'confirmation_failed') {
      setErrorMessage('We could not confirm your email link. It may have expired — try signing in or request a new link.');
    } else if (err === 'not_configured') {
      setErrorMessage('Account services are not configured yet. Please contact support.');
    } else if (params.get('reset') === '1') {
      setInfoMessage('Your password has been updated. You can now sign in with your new password.');
    }
    const rawNext = params.get('next') || '';
    const isLoginLoop = rawNext === '/account/login' || rawNext.startsWith('/account/login?');
    if (rawNext.startsWith('/') && !rawNext.startsWith('//') && !isLoginLoop) {
      setNextPath(rawNext);
    }
  }, []);

  // Already signed in? The Account entry point should show their details, not
  // this form — so send them straight to the account page.
  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setCheckingSession(false);
      return;
    }
    let active = true;
    const supabase = createClient();
    (async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!active) return;
        if (session) {
          router.replace(nextPath);
          return;
        }
      } catch {
        // Ignore and show the form.
      } finally {
        if (active) setCheckingSession(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [router, nextPath]);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/providers')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { google?: boolean } | null) => {
        if (!active) return;
        setGoogleEnabled(Boolean(data?.google));
        setProvidersLoaded(true);
      })
      .catch(() => {
        if (active) setProvidersLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const switchMode = (next: Mode) => {
    setMode(next);
    setErrorMessage(null);
    setInfoMessage(null);
  };

  /** Turn the sign-in identifier (email or phone number) into the account email. */
  const resolveAccountEmail = async (value: string): Promise<string> => {
    const trimmed = value.trim();
    if (!looksLikePhone(trimmed)) return trimmed.toLowerCase();
    const res = await fetch('/api/auth/resolve-phone', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: trimmed }),
    });
    const data = (await res.json().catch(() => null)) as { email?: string; error?: string } | null;
    if (!res.ok || !data?.email) {
      throw new Error(data?.error || 'We could not find an account with that phone number.');
    }
    return data.email.toLowerCase();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);
    if (!isSupabaseConfigured()) {
      setErrorMessage('Account services are not configured yet. Please contact support.');
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const cleanEmail = email.trim().toLowerCase();
    try {
      const resolvedEmail = await resolveAccountEmail(identifier);

      if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(resolvedEmail, {
          redirectTo: `${window.location.origin}/auth/callback?next=/account/reset-password`,
        });
        if (error) throw new Error(error.message);
        setInfoMessage(
          'If an account exists for that email address, a password reset link is on its way. Check your inbox and spam folder.'
        );
        return;
      }

      if (mode === 'signin') {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: resolvedEmail,
          password,
        });
        if (error) {
          const message = /invalid login credentials/i.test(error.message)
            ? 'Incorrect email or phone number, or password.'
            : /email not confirmed/i.test(error.message)
            ? 'Please confirm your email before signing in. Check your inbox for the confirmation link.'
            : error.message;
          throw new Error(message);
        }
        if (!data.session) throw new Error('Sign in failed. Please try again.');

        // Email authentication: an unconfirmed address can never reach the app.
        if (!data.user?.email_confirmed_at) {
          await supabase.auth.signOut();
          throw new Error(
            'Please confirm your email address before signing in. Check your inbox for the confirmation link.'
          );
        }

        showToast('Signed in successfully', 'success');
        // Full navigation guarantees middleware sees the fresh session cookies
        // instead of a cached redirect from before sign-in.
        window.location.assign(nextPath);
        return;
      }

      const cleanPhone = phoneDigits(phone);
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: { full_name: fullName.trim(), phone: cleanPhone },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/account`,
        },
      });
      if (error) {
        const message = /already.*(registered|exists)/i.test(error.message)
          ? 'An account with this email already exists. Try signing in instead.'
          : error.message;
        throw new Error(message);
      }
      if (data.session) {
        // Email authentication: never start a session for an unconfirmed address.
        if (!data.user?.email_confirmed_at) {
          await supabase.auth.signOut();
          setInfoMessage(
            'Account created! Check your email inbox to confirm your address, then sign in.'
          );
          setMode('signin');
          setPassword('');
          return;
        }
        if (cleanPhone) {
          await supabase
            .from('profiles')
            .update({ phone: cleanPhone, updated_at: new Date().toISOString() })
            .eq('id', data.session.user.id);
        }
        showToast('Account created', 'success');
        window.location.assign(nextPath);
      } else {
        setInfoMessage(
          'Account created! Check your email inbox to confirm your address, then sign in.'
        );
        setMode('signin');
        setPassword('');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Authentication failed';
      setErrorMessage(message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (!isSupabaseConfigured()) {
      setErrorMessage('Account services are not configured yet. Please contact support.');
      return;
    }
    if (!googleEnabled) {
      setErrorMessage(
        'Google sign-in is not enabled right now. Please use your email address and password.'
      );
      return;
    }
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=/account`,
          skipBrowserRedirect: true,
        },
      });
      if (error || !data?.url) {
        const rawError = error?.message || '';
        setErrorMessage(
          /not enabled/i.test(rawError)
            ? 'Google sign-in is not enabled right now. Please use email and password.'
            : /missing oauth secret/i.test(rawError)
            ? 'Google sign-in is not fully configured yet. Please use email and password.'
            : rawError || 'Could not start Google sign-in. Please try again.'
        );
        return;
      }
      window.location.assign(data.url);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Could not start Google sign-in. Please try again.'
      );
    }
  };

  if (checkingSession) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-2 border-royal_purple border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-5 sm:px-6 py-12 lg:py-20">
      <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-1.5">
          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-royal_purple">
            My Account
          </p>
          <h1 className="font-display font-extrabold text-[28px] text-text-primary">
            {mode === 'signin'
              ? 'Welcome Back'
              : mode === 'signup'
              ? 'Create Your Account'
              : 'Reset Your Password'}
          </h1>
          <p className="text-[13px] text-text-secondary">
            {mode === 'signin'
              ? 'Sign in with your email or phone number to track orders and manage your wishlist.'
              : mode === 'signup'
              ? 'Create an account for faster checkout and order tracking.'
              : 'Enter your email or phone number and we will send you a secure reset link.'}
          </p>
        </div>

        {mode !== 'forgot' && (
          <div className="grid grid-cols-2 p-1 bg-soft_lavender_grey rounded-xl">
            {(['signin', 'signup'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => switchMode(tab)}
                className={`py-2.5 rounded-lg text-[14px] font-semibold transition-colors cursor-pointer ${
                  mode === tab ? 'bg-white text-royal_purple shadow-sm' : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {tab === 'signin' ? 'Sign In' : 'Create Account'}
              </button>
            ))}
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 p-3 text-[13px] text-red-700 leading-relaxed"
          >
            {errorMessage}
          </div>
        )}
        {infoMessage && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-[13px] text-emerald-800 leading-relaxed flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{infoMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div className="relative">
              <User className="w-4 h-4 text-text-secondary absolute left-3.5 top-[38px]" />
              <Input
                label="Full Name"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="pl-10"
              />
            </div>
          )}
          {mode === 'signup' ? (
            <div className="relative">
              <Mail className="w-4 h-4 text-text-secondary absolute left-3.5 top-[38px]" />
              <Input
                label="Email Address"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-10"
              />
            </div>
          ) : (
            <div className="relative">
              <Mail className="w-4 h-4 text-text-secondary absolute left-3.5 top-[38px]" />
              <Input
                label="Email or phone number"
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                hint="Sign in with either one — e.g. you@email.com or 0803 123 4567."
                className="pl-10"
              />
            </div>
          )}
          {mode === 'signup' && (
            <div className="relative">
              <Phone className="w-4 h-4 text-text-secondary absolute left-3.5 top-[38px]" />
              <Input
                label="Phone Number (optional)"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                hint="Save it now and you can sign in with this number next time."
                className="pl-10"
              />
            </div>
          )}
          {mode !== 'forgot' && (
            <div className="relative">
              <Lock className="w-4 h-4 text-text-secondary absolute left-3.5 top-[38px]" />
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-10 pr-11"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-[34px] p-1 text-text-secondary hover:text-text-primary cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          )}

          {mode === 'signin' && (
            <div className="flex justify-end -mt-1">
              <button
                type="button"
                onClick={() => switchMode('forgot')}
                className="text-[13px] font-medium text-royal_purple hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
          )}

          <Button type="submit" variant="primary" isLoading={loading} className="w-full h-12">
            {mode === 'signin'
              ? 'Sign In'
              : mode === 'signup'
              ? 'Create Account'
              : 'Send Reset Link'}
          </Button>
        </form>

        {mode === 'forgot' && (
          <button
            type="button"
            onClick={() => switchMode('signin')}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-text-secondary hover:text-royal_purple cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to sign in
          </button>
        )}

        {mode !== 'forgot' && providersLoaded && googleEnabled && (
          <>
            <div className="relative py-1">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border-subtle" />
              </div>
              <div className="relative flex justify-center text-[12px] uppercase tracking-[0.1em]">
                <span className="bg-white px-3 text-text-secondary">Or</span>
              </div>
            </div>
            <Button variant="outline" onClick={handleGoogleLogin} className="w-full h-11">
              Continue with Google
            </Button>
          </>
        )}

      </div>
    </div>
  );
}
