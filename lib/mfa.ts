import type { SupabaseClient } from '@supabase/supabase-js';

export interface MfaFactorInfo {
  id: string;
  friendly_name?: string;
  factor_type?: string;
  status: 'verified' | 'unverified';
  created_at?: string;
  updated_at?: string;
}

export interface MfaState {
  currentLevel: string | null;
  nextLevel: string | null;
  factors: MfaFactorInfo[];
  verifiedFactor: MfaFactorInfo | null;
  unverifiedTotp: MfaFactorInfo[];
}

/**
 * Reads the session AAL and the user's enrolled TOTP factors from Supabase Auth.
 */
export async function assessMfa(supabase: SupabaseClient): Promise<MfaState> {
  const { data: aalData, error: aalError } =
    await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aalError) throw aalError;

  const { data: factorData, error: factorError } = await supabase.auth.mfa.listFactors();
  if (factorError) throw factorError;

  const rawTotp = (factorData?.totp ?? []) as Array<{
    id: string;
    friendly_name?: string | null;
    factor_type?: string;
    status: 'verified' | 'unverified';
    created_at?: string;
    updated_at?: string;
  }>;

  const factors: MfaFactorInfo[] = rawTotp.map((factor) => ({
    id: factor.id,
    friendly_name: factor.friendly_name || undefined,
    factor_type: factor.factor_type || 'totp',
    status: factor.status,
    created_at: factor.created_at,
    updated_at: factor.updated_at,
  }));

  const verifiedFactor = factors.find((factor) => factor.status === 'verified') || null;

  return {
    currentLevel: aalData?.currentLevel ?? null,
    nextLevel: aalData?.nextLevel ?? null,
    factors,
    verifiedFactor,
    unverifiedTotp: factors.filter((factor) => factor.status !== 'verified'),
  };
}

export function mapMfaError(rawMessage: string): string {
  const message = (rawMessage || '').toLowerCase();
  if (
    message.includes('invalid') &&
    (message.includes('code') || message.includes('totp') || message.includes('otp'))
  ) {
    return 'That code is incorrect or has expired. Enter the latest 6-digit code from your authenticator app.';
  }
  if (message.includes('already used') || message.includes('replay')) {
    return 'That code has already been used. Wait for your authenticator app to show a fresh code and try again.';
  }
  if (message.includes('expired')) {
    return 'That verification step expired. Please try again with a fresh code.';
  }
  if (message.includes('rate') || message.includes('too many') || message.includes('security')) {
    return 'Too many verification attempts. Please wait a moment and try again.';
  }
  if (message.includes('not enabled') || message.includes('mfa is not')) {
    return 'Two-factor authentication is not enabled on the authentication server yet. Please contact support.';
  }
  if (message.includes('failed to enroll') || message.includes('unverified factor')) {
    return 'Could not start two-factor setup right now. Please refresh and try again.';
  }
  return rawMessage || 'Two-factor verification failed. Please try again.';
}

export function normaliseQrCode(qrCode: string): string {
  if (!qrCode) return '';
  if (qrCode.startsWith('data:')) return qrCode;
  return `data:image/svg+xml;utf-8,${qrCode}`;
}
