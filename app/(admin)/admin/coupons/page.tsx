'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Tag, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/context/ToastContext';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { useLocalFormDraft } from '@/hooks/useLocalFormDraft';
import { formatCurrency } from '@/lib/utils';
import type { Coupon } from '@/types';

const COUPON_DRAFT_KEY = 'bg_draft_v1_admin_coupon_form';

interface CouponFormDraft {
  code: string;
  type: 'percentage' | 'fixed';
  value: string;
  minOrder: string;
  usageLimit: string;
  validTo: string;
}

function isBlankCouponDraft(draft: CouponFormDraft): boolean {
  return (
    !draft.code.trim() &&
    !draft.value.trim() &&
    !draft.usageLimit.trim() &&
    !draft.validTo.trim() &&
    (!draft.minOrder.trim() || draft.minOrder.trim() === '0') &&
    draft.type === 'percentage'
  );
}

function toDateInput(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export default function AdminCouponsPage() {
  const { showToast } = useToast();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [code, setCode] = useState('');
  const [type, setType] = useState<'percentage' | 'fixed'>('percentage');
  const [value, setValue] = useState('');
  const [minOrder, setMinOrder] = useState('0');
  const [usageLimit, setUsageLimit] = useState('');
  const [validTo, setValidTo] = useState('');

  // Retain a partially filled coupon form across refreshes/tab switches.
  const formDraft = useMemo<CouponFormDraft>(
    () => ({ code, type, value, minOrder, usageLimit, validTo }),
    [code, type, value, minOrder, usageLimit, validTo]
  );
  useLocalFormDraft<CouponFormDraft>({
    storageKey: COUPON_DRAFT_KEY,
    value: formDraft,
    isBlank: isBlankCouponDraft,
    onRestore: (draft) => {
      setCode(typeof draft.code === 'string' ? draft.code : '');
      setType(draft.type === 'fixed' ? 'fixed' : 'percentage');
      setValue(typeof draft.value === 'string' ? draft.value : '');
      setMinOrder(typeof draft.minOrder === 'string' ? draft.minOrder : '0');
      setUsageLimit(typeof draft.usageLimit === 'string' ? draft.usageLimit : '');
      setValidTo(typeof draft.validTo === 'string' ? draft.validTo : '');
    },
  });

  const loadCoupons = async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    const { data, error } = await supabase
      .from('coupons')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) showToast('Could not load coupons.', 'error');
    setCoupons((data ?? []) as Coupon[]);
    setLoading(false);
  };

  useEffect(() => {
    void loadCoupons();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = code.trim().toUpperCase();
    if (!normalized) return;
    const numericValue = Number(value);
    if (!Number.isFinite(numericValue) || numericValue <= 0) {
      showToast('Enter a valid discount value.', 'error');
      return;
    }
    if (type === 'percentage' && numericValue > 100) {
      showToast('Percentage discount cannot exceed 100%.', 'error');
      return;
    }
    if (!isSupabaseConfigured()) {
      showToast('Supabase is not configured.', 'error');
      return;
    }
    setSaving(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('coupons')
        .insert({
          code: normalized,
          type,
          value: numericValue,
          min_order_amount: Number(minOrder) || 0,
          usage_limit: usageLimit.trim() ? Math.max(1, Math.floor(Number(usageLimit))) : null,
          valid_to: toDateInput(validTo),
          is_active: true,
        })
        .select()
        .single();
      if (error) throw error;
      if (data) setCoupons((prev) => [data as Coupon, ...prev]);
      setCode('');
      setValue('');
      setMinOrder('0');
      setUsageLimit('');
      setValidTo('');
      showToast(`Coupon ${normalized} created`, 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not create coupon.';
      showToast(/duplicate|unique/i.test(message) ? 'A coupon with this code already exists.' : message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (coupon: Coupon) => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    const { error } = await supabase
      .from('coupons')
      .update({ is_active: !coupon.is_active })
      .eq('id', coupon.id);
    if (error) {
      showToast(error.message || 'Could not update coupon.', 'error');
      return;
    }
    setCoupons((prev) =>
      prev.map((c) => (c.id === coupon.id ? { ...c, is_active: !coupon.is_active } : c))
    );
    showToast(coupon.is_active ? 'Coupon deactivated' : 'Coupon activated', 'success');
  };

  const handleDelete = async (coupon: Coupon) => {
    if (!window.confirm(`Delete coupon ${coupon.code}? This cannot be undone.`)) return;
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    const { error } = await supabase.from('coupons').delete().eq('id', coupon.id);
    if (error) {
      showToast(error.message || 'Could not delete coupon.', 'error');
      return;
    }
    setCoupons((prev) => prev.filter((c) => c.id !== coupon.id));
    showToast('Coupon removed', 'info');
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display font-extrabold text-[30px] sm:text-[34px] tracking-tight text-text-primary">
          Coupons &amp; Discounts
        </h1>
        <p className="text-[14px] text-text-secondary mt-1">
          Create promotional codes, set limits and monitor usage.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleCreate}
          className="lg:col-span-4 bg-white rounded-2xl border border-border-subtle shadow-card p-6 space-y-4 h-fit"
        >
          <h2 className="font-display font-bold text-[19px] text-text-primary flex items-center gap-2">
            <Plus className="w-4 h-4 text-royal_purple" /> Create Coupon
          </h2>
          <Input
            label="Coupon Code"
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s+/g, ''))}
            placeholder="e.g. WELCOME10"
          />
          <div>
            <label htmlFor="coupon-type" className="block text-[13px] font-medium text-text-primary mb-1.5">
              Discount Type
            </label>
            <select
              id="coupon-type"
              value={type}
              onChange={(e) => setType(e.target.value as 'percentage' | 'fixed')}
              className="w-full h-11 px-3 rounded-xl border border-border-subtle text-[14px] bg-white focus:outline-none focus:border-royal_purple"
            >
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed Amount (₦)</option>
            </select>
          </div>
          <Input
            label={type === 'percentage' ? 'Discount (%)' : 'Discount Amount (₦)'}
            type="number"
            min="0"
            step={type === 'percentage' ? '1' : '0.01'}
            required
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
          <Input
            label="Minimum Order Amount (₦)"
            type="number"
            min="0"
            step="0.01"
            value={minOrder}
            onChange={(e) => setMinOrder(e.target.value)}
          />
          <Input
            label="Total Usage Limit (optional)"
            type="number"
            min="1"
            step="1"
            value={usageLimit}
            onChange={(e) => setUsageLimit(e.target.value)}
            placeholder="Unlimited when blank"
          />
          <div>
            <label htmlFor="coupon-expiry" className="block text-[13px] font-medium text-text-primary mb-1.5">
              Expiry Date (optional)
            </label>
            <input
              id="coupon-expiry"
              type="datetime-local"
              value={validTo}
              onChange={(e) => setValidTo(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-border-subtle text-[14px] bg-white focus:outline-none focus:border-royal_purple"
            />
          </div>
          <Button type="submit" variant="primary" className="w-full" isLoading={saving}>
            Save Coupon
          </Button>
          <p className="text-[12px] text-text-secondary leading-relaxed">
            Only create real promotions. Discounts are validated on the server at checkout.
          </p>
        </form>

        <div className="lg:col-span-8 bg-white rounded-2xl border border-border-subtle shadow-card divide-y divide-border-subtle">
          {loading ? (
            <p className="p-8 text-center text-[14px] text-text-secondary">Loading coupons…</p>
          ) : coupons.length === 0 ? (
            <div className="p-10 text-center">
              <div className="w-14 h-14 rounded-2xl bg-soft_lavender_grey flex items-center justify-center mx-auto mb-3">
                <Tag className="w-6 h-6 text-royal_purple" />
              </div>
              <p className="text-[15px] font-semibold text-text-primary mb-1">No coupons yet</p>
              <p className="text-[13px] text-text-secondary">
                Create a coupon to run a genuine promotion.
              </p>
            </div>
          ) : (
            coupons.map((c) => {
              const expired = c.valid_to ? new Date(c.valid_to).getTime() < Date.now() : false;
              return (
                <div key={c.id} className="p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-display font-bold text-[15px] tracking-wide text-text-primary">
                        {c.code}
                      </p>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          !c.is_active || expired
                            ? 'bg-neutral-100 text-neutral-600'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {expired ? 'Expired' : c.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <p className="text-[13px] text-text-secondary mt-0.5">
                      {c.type === 'percentage'
                        ? `${c.value}% off`
                        : `${formatCurrency(Number(c.value))} off`}
                      {Number(c.min_order_amount) > 0
                        ? ` · Min order ${formatCurrency(Number(c.min_order_amount))}`
                        : ''}
                      {` · Used ${c.times_used}${c.usage_limit ? ` / ${c.usage_limit}` : ''} times`}
                      {c.valid_to ? ` · Expires ${new Date(c.valid_to).toLocaleDateString('en-NG')}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button size="sm" variant="outline" onClick={() => toggleActive(c)}>
                      {c.is_active ? 'Deactivate' : 'Activate'}
                    </Button>
                    <button
                      type="button"
                      onClick={() => handleDelete(c)}
                      aria-label={`Delete coupon ${c.code}`}
                      className="p-2 text-text-secondary hover:text-destructive rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
