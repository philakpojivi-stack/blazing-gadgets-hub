'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { TwoFactorGate } from '@/components/auth/TwoFactorGate';
import { Button } from '@/components/ui/Button';
import { useAuth } from '@/context/AuthContext';
import { isSupabaseConfigured } from '@/lib/supabase/client';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isAdmin, isLoading, signOut } = useAuth();
  const configured = isSupabaseConfigured();
  const isLoginRoute = pathname === '/admin/login';

  useEffect(() => {
    if (!configured || isLoginRoute) return;
    if (!isLoading && !user) {
      router.replace('/admin/login');
    }
  }, [configured, isLoginRoute, isLoading, user, router]);

  // Admin login page has its own full-screen layout.
  if (isLoginRoute) {
    return <>{children}</>;
  }

  if (configured && isLoading) {
    return (
      <div className="min-h-screen bg-admin-content flex items-center justify-center">
        <div className="w-12 h-12 rounded-full border-2 border-royal_purple border-t-transparent animate-spin" />
      </div>
    );
  }

  if (configured && !user) {
    return null;
  }

  if (configured && !isAdmin) {
    return (
      <div className="min-h-screen bg-admin-content flex items-center justify-center px-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-border-subtle shadow-card p-8 text-center space-y-4">
          <div className="mx-auto w-11 h-11 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <h1 className="font-display text-[26px] text-text-primary">Admin access required</h1>
          <p className="text-[14px] text-text-secondary">
            You are signed in as {user?.email}, which is not an admin account.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
            <Button
              variant="primary"
              onClick={async () => {
                await signOut();
                router.replace('/admin/login');
              }}
            >
              Sign in as admin
            </Button>
            <Link href="/">
              <Button variant="outline" className="w-full">
                Back to store
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <TwoFactorGate
      accountEmail={user?.email}
      wrapperClassName="min-h-screen bg-admin-content flex items-center justify-center px-6 py-16"
      onSignOut={async () => {
        await signOut();
        router.replace('/admin/login');
      }}
    >
      <div className="min-h-screen bg-admin-content flex">
        <AdminSidebar />
        <main className="flex-1 min-w-0 pt-14 lg:pt-0">
          <div className="p-6 lg:p-10 max-w-[1400px] mx-auto">{children}</div>
        </main>
      </div>
    </TwoFactorGate>
  );
}
