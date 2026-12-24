'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { createClient } from '@/lib/supabase/client';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw new Error(updateError.message);
      router.push('/account/login?reset=1');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update your password.');
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-5 sm:px-6 py-12 lg:py-20">
      <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-6 sm:p-8 space-y-5">
        <div className="text-center space-y-1.5">
          <span className="w-12 h-12 rounded-2xl bg-royal_purple-soft text-royal_purple inline-flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </span>
          <h1 className="font-display font-extrabold text-[26px] text-text-primary">
            Set a New Password
          </h1>
          <p className="text-[13px] text-text-secondary">
            Choose a strong password of at least 8 characters.
          </p>
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-red-50 border border-red-200 p-3 text-[13px] text-red-700">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="New Password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Input
            label="Confirm New Password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
          <Button type="submit" variant="primary" isLoading={loading} className="w-full h-12">
            Update Password
          </Button>
        </form>

        <p className="text-center text-[13px] text-text-secondary">
          <Link href="/account/login" className="text-royal_purple font-semibold hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
