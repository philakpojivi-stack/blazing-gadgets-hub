'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Loader2, ShieldCheck, ShieldOff } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { assessMfa, mapMfaError, normaliseQrCode, type MfaFactorInfo } from '@/lib/mfa';

/**
 * Optional authenticator-app (TOTP) two-factor authentication.
 *
 * This is a self-service extra layer: nothing is required at sign-up or at
 * sign-in. An account that already exists can turn it on here, and turn it off
 * again at any time.
 */
export function TwoFactorSettings() {
  const [loading, setLoading] = useState(true);
  const [factor, setFactor] = useState<MfaFactorInfo | null>(null);
  const [phase, setPhase] = useState<'idle' | 'enrolling'>('idle');
  const [factorId, setFactorId] = useState('');
  const [qrCode, setQrCode] = useState('');
  const [secret, setSecret] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDisable, setConfirmDisable] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    try {
      const supabase = createClient();
      const state = await assessMfa(supabase);
      setFactor(state.verifiedFactor);
    } catch (err) {
      setError(
        mapMfaError(err instanceof Error ? err.message : 'Could not read your 2FA status.')
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const startSetup = async () => {
    setError(null);
    setNotice(null);
    setConfirmDisable(false);
    setBusy(true);
    setQrCode('');
    setSecret('');
    setCode('');
    try {
      const supabase = createClient();
      const state = await assessMfa(supabase);

      // Clear stale, unverified enrollments so the QR code is always fresh.
      for (const stale of state.unverifiedTotp) {
        try {
          await supabase.auth.mfa.unenroll({ factorId: stale.id });
        } catch {
          // Ignore cleanup failures.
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
      setPhase('enrolling');
    } catch (err) {
      setError(
        mapMfaError(err instanceof Error ? err.message : 'Could not start authenticator setup.')
      );
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.replace(/\D/g, '').slice(0, 6);
    if (cleanCode.length !== 6) {
      setError('Enter the 6-digit code shown in your authenticator app.');
      return;
    }
    if (!factorId) {
      setError('Setup is not ready yet. Start the setup again.');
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
      setQrCode('');
      setSecret('');
      setPhase('idle');
      setNotice(
        'Two-factor authentication is now enabled for your account. Keep your authenticator app safe — you can disable this at any time.'
      );
      await refresh();
    } catch (err) {
      setError(mapMfaError(err instanceof Error ? err.message : 'Verification failed.'));
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    if (!factor) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const supabase = createClient();
      const { error: unenrollError } = await supabase.auth.mfa.unenroll({
        factorId: factor.id,
      });
      if (unenrollError) throw unenrollError;
      setConfirmDisable(false);
      setFactor(null);
      setNotice('Two-factor authentication has been turned off for your account.');
      await refresh();
    } catch (err) {
      setError(
        mapMfaError(err instanceof Error ? err.message : 'Could not disable two-factor.')
      );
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

  return (
    <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-5 sm:p-7 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-[19px] text-text-primary flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-royal_purple" /> Two-Factor Authentication
          </h2>
          <p className="text-[13px] text-text-secondary mt-1 leading-relaxed">
            Optional extra protection using an authenticator app (Google Authenticator, Authy,
            Microsoft Authenticator or 1Password). It is not required to sign in — you can turn it
            on now and remove it whenever you like.
          </p>
        </div>
        <span
          className={`shrink-0 text-[11px] font-semibold uppercase tracking-[0.08em] px-2.5 py-1 rounded-full border ${
            factor
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
              : 'bg-neutral-100 text-neutral-600 border-neutral-200'
          }`}
        >
          {factor ? 'Enabled' : 'Off'}
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl bg-red-50 border border-red-200 p-3 text-[13px] text-red-700 leading-relaxed"
        >
          {error}
        </div>
      )}
      {notice && !error && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-[13px] text-emerald-800 leading-relaxed">
          {notice}
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-2 text-[13px] text-text-secondary py-2">
          <Loader2 className="w-4 h-4 animate-spin text-royal_purple" />
          Checking your two-factor status…
        </div>
      )}

      {!loading && factor && phase === 'idle' && (
        <div className="space-y-3">
          <div className="rounded-xl border border-border-subtle bg-background-lavender p-3.5">
            <p className="text-[13px] text-text-primary font-medium">
              Authenticator app is protecting this account
            </p>
            <p className="text-[12px] text-text-secondary mt-1">
              {factor.friendly_name ? `${factor.friendly_name} · ` : ''}
              Added{' '}
              {factor.created_at
                ? new Date(factor.created_at).toLocaleDateString('en-NG', {
                    dateStyle: 'medium',
                  })
                : 'recently'}
              .
            </p>
          </div>

          {!confirmDisable ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setConfirmDisable(true);
                  setNotice(null);
                  setError(null);
                }}
                disabled={busy}
              >
                <ShieldOff className="w-4 h-4" />
                Turn off 2FA
              </Button>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 space-y-3">
              <p className="text-[13px] text-amber-900 leading-relaxed">
                Turn off two-factor authentication? Your account will be protected by your password
                only.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="primary" onClick={disable} isLoading={busy}>
                  Yes, turn off 2FA
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setConfirmDisable(false)}
                  disabled={busy}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {!loading && !factor && phase === 'idle' && (
        <div className="space-y-3">
          <Button type="button" variant="primary" onClick={startSetup} isLoading={busy}>
            <ShieldCheck className="w-4 h-4" />
            Set up authenticator app
          </Button>
          <p className="text-[12px] text-text-secondary">
            You will scan a QR code with your authenticator app, then enter the 6-digit code it
            shows to confirm.
          </p>
        </div>
      )}

      {phase === 'enrolling' && (
        <div className="space-y-4">
          {qrCode ? (
            <>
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

              <form onSubmit={handleVerify} className="space-y-3">
                <div>
                  <label
                    htmlFor="twofa-setup-code"
                    className="block text-[13px] font-medium text-text-primary mb-1.5"
                  >
                    Enter the 6-digit code from your app
                  </label>
                  <input
                    id="twofa-setup-code"
                    name="twofa-setup-code"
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
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" variant="primary" isLoading={busy}>
                    Verify &amp; Enable 2FA
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setPhase('idle');
                      setQrCode('');
                      setSecret('');
                      setCode('');
                      setError(null);
                    }}
                    disabled={busy}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex items-center gap-2 text-[13px] text-text-secondary py-2">
              <Loader2 className="w-4 h-4 animate-spin text-royal_purple" />
              Preparing your authenticator setup…
            </div>
          )}
        </div>
      )}
    </div>
  );
}
