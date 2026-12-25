'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, ShieldCheck, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { useLocalFormDraft } from '@/hooks/useLocalFormDraft';
import {
  isActualRevenueStatus,
  normalizeRevenueStatus,
} from '@/lib/order-revenue';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { Profile } from '@/types';

const NEW_ADMIN_DRAFT_KEY = 'bg_draft_v1_admin_new_admin_form';

interface NewAdminDraft {
  fullName: string;
  email: string;
}

interface AdminAllowlistRow {
  id: string;
  email: string;
  full_name: string | null;
  created_at: string;
}

interface CustomerOrderSummary {
  email: string;
  orders: number;
  paidValue: number;
}

export default function AdminCustomersPage() {
  const { isAdmin } = useAuth();
  const { showToast } = useToast();
  const [customers, setCustomers] = useState<Profile[]>([]);
  const [orderSummary, setOrderSummary] = useState<Record<string, CustomerOrderSummary>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [allowlist, setAllowlist] = useState<AdminAllowlistRow[]>([]);
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Keep the new-admin name/email across refreshes. The temporary password is
  // deliberately never written to browser storage.
  const newAdminDraft = useMemo<NewAdminDraft>(
    () => ({ fullName: newFullName, email: newEmail }),
    [newFullName, newEmail]
  );
  useLocalFormDraft<NewAdminDraft>({
    storageKey: NEW_ADMIN_DRAFT_KEY,
    enabled: isAdmin,
    value: newAdminDraft,
    isBlank: (draft) => !draft.fullName.trim() && !draft.email.trim(),
    onRestore: (draft) => {
      setNewFullName(typeof draft.fullName === 'string' ? draft.fullName : '');
      setNewEmail(typeof draft.email === 'string' ? draft.email : '');
    },
  });

  const loadProfiles = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    const [profileRes, orderRes] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('orders').select('email, total, payment_status, revenue_status'),
    ]);
    if (profileRes.data) setCustomers(profileRes.data as Profile[]);
    const map: Record<string, CustomerOrderSummary> = {};
    ((
      orderRes.data ?? []
    ) as Array<{ email: string; total: number; payment_status: string; revenue_status: string }>).forEach(
      (o) => {
        const key = (o.email || '').toLowerCase();
        if (!key) return;
        if (normalizeRevenueStatus(o.revenue_status) === 'test') return;
        const entry = map[key] || { email: key, orders: 0, paidValue: 0 };
        entry.orders += 1;
        if (isActualRevenueStatus(o.revenue_status)) entry.paidValue += Number(o.total || 0);
        map[key] = entry;
      }
    );
    setOrderSummary(map);
    setLoading(false);
  }, []);

  const loadAllowlist = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    const { data, error } = await supabase
      .from('admin_allowlist')
      .select('id, email, full_name, created_at')
      .order('created_at', { ascending: false });
    if (!error && data) setAllowlist(data as AdminAllowlistRow[]);
  }, []);

  useEffect(() => {
    void loadProfiles();
  }, [loadProfiles]);

  useEffect(() => {
    if (!isAdmin) return;
    void loadAllowlist();
  }, [isAdmin, loadAllowlist]);

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!isSupabaseConfigured()) {
      const message = 'Supabase is not configured in .env.local.';
      setFormError(message);
      showToast(message, 'error');
      return;
    }
    setCreatingAdmin(true);
    try {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error('Your admin session has expired. Please sign in again.');
      }
      const response = await fetch('/api/admin/signup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          fullName: newFullName.trim(),
          email: newEmail.trim().toLowerCase(),
          password: newPassword,
        }),
      });
      let result: { error?: string; success?: boolean } = {};
      try {
        result = await response.json();
      } catch {
        result = {};
      }
      if (!response.ok) throw new Error(result.error || 'Could not create admin account.');
      showToast('Admin account created', 'success');
      setNewFullName('');
      setNewEmail('');
      setNewPassword('');
      await Promise.all([loadProfiles(), loadAllowlist()]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not create admin account.';
      setFormError(message);
      showToast(message, 'error');
    } finally {
      setCreatingAdmin(false);
    }
  };

  const filtered = useMemo(
    () =>
      customers.filter(
        (c) =>
          c.email.toLowerCase().includes(search.toLowerCase()) ||
          (c.full_name || '').toLowerCase().includes(search.toLowerCase())
      ),
    [customers, search]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-extrabold text-[30px] sm:text-[34px] tracking-tight text-text-primary">
          Customers
        </h1>
        <p className="text-[14px] text-text-secondary mt-1">
          Registered profiles, order history summaries and admin access.
        </p>
      </div>

      {isAdmin && (
        <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-6 space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-royal_purple-soft text-royal_purple flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-[20px] text-text-primary">Create Admin Account</h2>
              <p className="text-[13px] text-text-secondary mt-1 leading-relaxed">
                Add another admin. The new email is automatically added to the Supabase{' '}
                <code className="px-1 py-0.5 rounded bg-soft_lavender_grey text-text-primary">admin_allowlist</code>{' '}
                table, and only signed-in admins can use this form.
              </p>
            </div>
          </div>

          {formError && (
            <div role="alert" className="rounded-xl bg-red-50 border border-red-200 p-3 text-[13px] text-destructive">
              {formError}
            </div>
          )}

          <form onSubmit={handleCreateAdmin} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Input
                label="Full Name"
                required
                autoComplete="off"
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
              />
              <Input
                label="Email Address"
                type="email"
                required
                autoComplete="off"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
              />
              <Input
                label="Temporary Password"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <Button type="submit" variant="primary" isLoading={creatingAdmin}>
              Create Admin Account
            </Button>
          </form>

          <div className="pt-2 border-t border-border-subtle">
            <div className="flex items-center gap-2 pt-4 pb-3">
              <ShieldCheck className="w-4 h-4 text-royal_purple" />
              <h3 className="text-[14px] font-semibold text-text-primary">Admin allowlist</h3>
              <span className="text-[12px] text-text-secondary">(manage rows in Supabase Table Editor)</span>
            </div>
            {allowlist.length === 0 ? (
              <p className="text-[13px] text-text-secondary">
                No admin emails are in{' '}
                <code className="px-1 py-0.5 rounded bg-soft_lavender_grey text-text-primary">admin_allowlist</code>{' '}
                yet. Add a row with an email in Supabase Table Editor.
              </p>
            ) : (
              <div className="overflow-x-auto border border-border-subtle rounded-xl">
                <table className="w-full text-left text-[13px]">
                  <thead className="bg-background-lavender text-[11px] uppercase tracking-[0.06em] text-text-secondary">
                    <tr>
                      <th className="p-3">Email</th>
                      <th className="p-3">Name</th>
                      <th className="p-3">Added</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {allowlist.map((row) => (
                      <tr key={row.id}>
                        <td className="p-3 font-medium">{row.email}</td>
                        <td className="p-3 text-text-secondary">{row.full_name || '—'}</td>
                        <td className="p-3 text-text-secondary">{formatDate(row.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="bg-white p-4 rounded-2xl border border-border-subtle shadow-card">
        <div className="relative max-w-sm">
          <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customers by name or email…"
            className="w-full h-10 pl-9 pr-3 text-[14px] border border-border-subtle rounded-xl focus:outline-none focus:border-royal_purple"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-border-subtle shadow-card overflow-x-auto">
        <table className="w-full text-left text-[14px] min-w-[760px]">
          <thead className="bg-background-lavender border-b border-border-subtle text-[11px] uppercase tracking-[0.08em] text-text-secondary">
            <tr>
              <th className="p-4">Name</th>
              <th className="p-4">Email</th>
              <th className="p-4">Role</th>
              <th className="p-4">Orders (non-test)</th>
              <th className="p-4">Actual Revenue</th>
              <th className="p-4">Joined</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {loading ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-text-secondary">Loading customers…</td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-text-secondary">
                  {customers.length === 0 ? 'No customers yet.' : 'No customers match your search.'}
                </td>
              </tr>
            ) : (
              filtered.map((c) => {
                const summary = orderSummary[c.email.toLowerCase()];
                return (
                  <tr key={c.id} className="hover:bg-background-lavender/60">
                    <td className="p-4 font-medium text-text-primary">{c.full_name || '—'}</td>
                    <td className="p-4 text-text-secondary">{c.email}</td>
                    <td className="p-4">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize ${
                          c.role === 'admin'
                            ? 'bg-royal_purple-soft text-royal_purple'
                            : 'bg-soft_lavender_grey text-text-secondary'
                        }`}
                      >
                        {c.role}
                      </span>
                    </td>
                    <td className="p-4 text-text-secondary">{summary?.orders ?? 0}</td>
                    <td className="p-4 font-semibold text-text-primary">
                      {formatCurrency(summary?.paidValue ?? 0)}
                    </td>
                    <td className="p-4 text-text-secondary">{formatDate(c.created_at)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
