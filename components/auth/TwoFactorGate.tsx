'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Loader2, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { createClient } from '@/lib/supabase/client';
import { assessMfa, mapMfaError, normaliseQrCode } from '@/lib/mfa';

type GatePhase = 'loading' | 'challenge' | 'enroll' | 'error' | 'verified';

interface TwoFactorGateProps {
  children?: React.ReactNode;
  onVerified?: () => void;
  onSignOut?: () => void | Promise<void>;
  accountEmail?: string | null;
  wrapperClassName?: string;
}

/**
 * Mandatory TOTP two-factor gate.
 *
 * - If the session is already AAL2, children (or onVerified) are released.
 * - If the user has a verified authenticator, a 6-digit code is required.
 * - If not, the user must enroll an authenticator app before continuing.
 */
export function TwoFactorGate({
  children,
  onVerified,
  onSignOut,
  accountEmail,
  wrapperClassName,
}: TwoFactorGateProps) {
  const [phase, setPhase] = useState<GatePhase>('loading');
  const [verified, setVerified] = useState(false);
  const [factorId, setFactorId] = useState('');
  const [qrCode, setQrCode] = useState('');
  const [secret, setSecret] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [copied, setCopied] = useState(false);

  const bootRef = useRef<Promise<void> | null>(null);
  const notifiedRef = useRef(false);
  const onVerifiedRef = useRef(onVerified);
  const onSignOutRef = useRef(onSignOut);

  useEffect(() => {
    onVerifiedRef.current = onVerified;
  }, [onVerified]);

  useEffect(() => {
    onSignOutRef.current = onSignOut;
  }, [onSignOut]);

  const startEnrollment = useCallback(async () => {
    setPhase('enroll');
    setEnrolling(true);
    setError(null);
    setQrCode('');
    setSecret('');
    try {
      const supabase = createClient();
      const state = await assessMfa(supabase);

      if (state.currentLevel === 'aal2') {
        setVerified(true);
        setPhase('verified');
        return;
      }
      if (state.verifiedFactor) {
        setFactorId(state.verifiedFactor.id);
        setPhase('challenge');
        return;
      }

      // Clean up stale unverified enrollments so the QR code is always fresh.
      for (const factor of state.unverifiedTotp) {
        try {
          await supabase.auth.mfa.unenroll({ factorId: factor.id });
        } catch {
          // Ignore cleanup failures; enroll will report a real error if blocked.
        }
      }

      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'Blazing Gadgets Hub',
      });
      if (enrollError) throw enrollError;
      if (!data?.totp) throw new Error('Could not create an authenticator setup key.');

      setFactorId(data.id);
      setQrCode(normaliseQrCode(data.totp.qr_code));
      setSecret(data.totp.secret);
      setPhase('enroll');
    } catch (err) {
      setPhase('error');
      setError(
        mapMfaError(err instanceof Error ? err.message : 'Could not start two-factor setup.')
      );
    } finally {
      setEnrolling(false);
    }
  }, []);

  useEffect(() => {
    if (!bootRef.current) {
      bootRef.current = (async () => {
        try {
          const supabase = createClient();
          const state = await assessMfa(supabase);
          if (state.currentLevel === 'aal2') {
            setVerified(true);
            setPhase('verified');
            return;
          }
          if (state.verifiedFactor) {
            setFactorId(state.verifiedFactor.id);
            setPhase('challenge');
            return;
          }
          await startEnrollment();
        } catch (err) {
          setPhase('error');
          setError(
            mapMfaError(
              err instanceof Error ? err.message : 'Could not check your two-factor status.'
            )
          );
        }
      })();
    }
  }, [startEnrollment]);

  useEffect(() => {
    if (!verified || children) return;
    if (notifiedRef.current) return;
    notifiedRef.current = true;
    onVerifiedRef.current?.();
  }, [verified, children]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.replace(/\D/g, '').slice(0, 6);
    if (cleanCode.length !== 6) {
      setError('Enter the 6-digit code from your authenticator app.');
      return;
    }
    if (!factorId) {
      setError('Authenticator setup is not ready yet. Please wait a moment and try again.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
        factorId,
        code: cleanCode,
      });
      if (verifyError) throw verifyError;
      setCode('');
      setVerified(true);
      setPhase('verified');
    } catch (err) {
      setError(mapMfaError(err instanceof Error ? err.message : 'Verification failed.'));
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      if (onSignOutRef.current) {
        await onSignOutRef.current();
      } else {
        const supabase = createClient();
        await supabase.auth.signOut();
        window.location.assign('/account/login');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCopySecret = async () => {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Could not copy automatically. Select the setup key and copy it manually.');
    }
  };

  if (verified && children) {
    return <>{children}</>;
  }

  const heading =
    phase === 'challenge'
      ? 'Two-Factor Verification'
      : phase === 'verified'
      ? 'Verified'
      : phase === 'error'
      ? 'Two-Factor Verification'
      : 'Set Up Two-Factor Authentication';

  const intro =
    phase === 'challenge'
      ? 'Enter the 6-digit code from your authenticator app to finish signing in.'
      : phase === 'verified'
      ? 'Verification complete. Redirecting you now…'
      : phase === 'error'
      ? 'We could not complete the two-factor check.'
      : 'For your security, two-factor authentication is required on every new login. Scan the QR code with Google Authenticator, Authy, Microsoft Authenticator, or 1Password, then enter the 6-digit code.';

  return (
    <div className={wrapperClassName ?? 'flex items-center justify-center py-10'}>
      <div className="w-full max-w-md bg-white rounded-2xl border border-border-subtle shadow-card p-6 sm:p-8 space-y-5">
        <div className="text-center space-y-2">
          <div className="mx-auto w-11 h-11 rounded-xl bg-royal_purple/10 text-royal_purple flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-royal_purple">
            Account Security
          </p>
          <h1 className="font-display font-extrabold text-[26px] text-text-primary">{heading}</h1>
          <p className="text-[13px] text-text-secondary leading-relaxed">{intro}</p>
          {accountEmail && phase !== 'verified' && (
            <p className="text-[12px] text-text-secondary">
              Signed in as <span className="font-medium text-text-primary">{accountEmail}</span>
            </p>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 p-3 text-[13px] text-red-700 leading-relaxed"
          >
            {error}
          </div>
        )}

        {(phase === 'loading' || (phase === 'enroll' && enrolling && !qrCode)) && (
          <div className="py-6 flex flex-col items-center gap-3 text-center">
            <Loader2 className="w-6 h-6 text-royal_purple animate-spin" />
            <p className="text-[13px] text-text-secondary">
              {phase === 'loading'
                ? 'Checking your account security…'
                : 'Preparing your authenticator setup…'}
            </p>
          </div>
        )}

        {phase === 'challenge' && (
          <form onSubmit={handleVerify} className="space-y-4">
            <div>
              <label
                htmlFor="mfa-code"
                className="block text-[13px] font-medium text-text-primary mb-1.5"
              >
                Authenticator code
              </label>
              <input
                id="mfa-code"
                name="mfa-code"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="one-time-code"
                maxLength={6}
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-full h-13 px-4 rounded-xl border border-border-subtle bg-white text-center text-[22px] font-semibold tracking-[0.35em] text-text-primary focus:outline-none focus:border-royal_purple focus:ring-2 focus:ring-royal_purple/15"
              />
            </div>
            <Button type="submit" variant="primary" isLoading={busy} className="w-full h-12">
              Verify &amp; Continue
            </Button>
          </form>
        )}

        {phase === 'enroll' && qrCode && (
          <form onSubmit={handleVerify} className="space-y-4">
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-border-subtle bg-background-lavender p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrCode}
                alt="QR code to add Blazing Gadgets Hub to your authenticator app"
                className="w-44 h-44 rounded-xl bg-white p-2 border border-border-subtle"
              />
              <p className="text-[12px] text-text-secondary text-center">
                Scan this QR code with your authenticator app
              </p>
            </div>

            <div>
              <p className="text-[12px] font-medium text-text-secondary mb-1.5">
                Can&apos;t scan? Enter this setup key manually:
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 min-w-0 break-all rounded-xl border border-border-subtle bg-white px-3 py-2.5 text-[13px] font-semibold tracking-[0.08em] text-text-primary">
                  {secret}
                </code>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopySecret}
                  aria-label="Copy setup key"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </Button>
              </div>
            </div>

            <div>
              <label
                htmlFor="mfa-enroll-code"
                className="block text-[13px] font-medium text-text-primary mb-1.5"
              >
                Enter the 6-digit code from your app
              </label>
              <input
                id="mfa-enroll-code"
                name="mfa-enroll-code"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="one-time-code"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-full h-13 px-4 rounded-xl border border-border-subtle bg-white text-center text-[22px] font-semibold tracking-[0.35em] text-text-primary focus:outline-none focus:border-royal_purple focus:ring-2 focus:ring-royal_purple/15"
              />
            </div>

            <Button type="submit" variant="primary" isLoading={busy} className="w-full h-12">
              Verify &amp; Enable 2FA
            </Button>
          </form>
        )}

        {phase === 'verified' && !children && (
          <div className="py-6 flex flex-col items-center gap-3 text-center">
            <Loader2 className="w-6 h-6 text-royal_purple animate-spin" />
            <p className="text-[13px] text-text-secondary">Opening your account…</p>
          </div>
        )}

        {phase === 'error' && (
          <div className="space-y-3">
            <Button
              type="button"
              variant="primary"
              className="w-full h-12"
              onClick={() => {
                setError(null);
                setPhase('loading');
                void startEnrollment();
              }}
            >
              <RefreshCw className="w-4 h-4" />
              Try again
            </Button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full text-center text-[13px] font-medium text-text-secondary hover:text-royal_purple cursor-pointer"
            >
              Reload the page
            </button>
          </div>
        )}

        {phase !== 'verified' && phase !== 'error' && (
          <button
            type="button"
            onClick={handleSignOut}
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-1.5 text-[13px] font-medium text-text-secondary hover:text-royal_purple disabled:opacity-50 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out and use another account
          </button>
        )}
      </div>
    </div>
  );
}
