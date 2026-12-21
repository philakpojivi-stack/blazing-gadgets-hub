'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  BadgeCheck,
  CreditCard,
  ExternalLink,
  RefreshCcw,
  Search,
  Wallet,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/context/ToastContext';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { formatCurrency, formatDateTime, getBankTransferDetails } from '@/lib/utils';
import type { Payment } from '@/types';

interface PaymentOrderRow {
  id: string;
  order_number: string;
  email: string;
  total: number;
  payment_status: string;
  fulfillment_status: string;
  payment_provider: string | null;
}

const STATUS_BADGE: Record<string, { label: string; className: string }> = {
  paid: { label: 'Paid', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  pending: { label: 'Pending', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  failed: { label: 'Failed', className: 'bg-red-50 text-red-700 border-red-200' },
  refunded: { label: 'Refunded', className: 'bg-neutral-100 text-neutral-700 border-neutral-200' },
  abandoned: { label: 'Abandoned', className: 'bg-neutral-100 text-neutral-700 border-neutral-200' },
};

const PROVIDER_LABEL: Record<string, string> = {
  paystack: 'Paystack',
  flutterwave: 'Flutterwave',
  bank_transfer: 'Bank Transfer',
  pay_on_delivery: 'Pay on Delivery',
  manual: 'Manual',
};

export default function AdminPaymentsPage() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [orders, setOrders] = useState<Record<string, PaymentOrderRow>>({});
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [providerFilter, setProviderFilter] = useState('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    const { data: paymentRows, error } = await supabase
      .from('payments')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(300);
    if (error) showToast('Could not load payments.', 'error');
    const list = (paymentRows ?? []) as Payment[];
    setPayments(list);

    const orderIds = Array.from(new Set(list.map((p) => p.order_id).filter(Boolean)));
    if (orderIds.length > 0) {
      const { data: orderRows } = await supabase
        .from('orders')
        .select('id, order_number, email, total, payment_status, fulfillment_status, payment_provider')
        .in('id', orderIds);
      const map: Record<string, PaymentOrderRow> = {};
      ((orderRows ?? []) as PaymentOrderRow[]).forEach((o) => {
        map[o.id] = o;
      });
      setOrders(map);
    } else {
      setOrders({});
    }
    setLoading(false);
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    const paid = payments.filter((p) => p.status === 'paid');
    const pending = payments.filter((p) => p.status === 'pending');
    const failed = payments.filter((p) => p.status === 'failed');
    return {
      paidValue: paid.reduce((sum, p) => sum + Number(p.amount || 0), 0),
      paidCount: paid.length,
      pendingCount: pending.length,
      failedCount: failed.length,
    };
  }, [payments]);

  const filtered = useMemo(() => {
    return payments.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (providerFilter !== 'all' && p.provider !== providerFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const order = orders[p.order_id];
        const haystack = [p.reference, p.gateway_reference, p.payer_name, order?.order_number, order?.email]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [payments, orders, search, statusFilter, providerFilter]);

  const runAction = async (
    payment: Payment,
    payload: Record<string, unknown>,
    successMessage: string,
    confirmMessage?: string
  ) => {
    if (confirmMessage && !window.confirm(confirmMessage)) return;
    setBusyId(payment.id);
    try {
      const res = await fetch(`/api/admin/orders/${payment.order_id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed.');
      showToast(data.status === 'already_paid' ? 'Payment was already confirmed.' : successMessage, 'success');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const cards = [
    { label: 'Verified Payments Value', value: formatCurrency(stats.paidValue), sub: `${stats.paidCount} paid record${stats.paidCount === 1 ? '' : 's'}`, icon: Wallet },
    { label: 'Awaiting Verification', value: String(stats.pendingCount), sub: 'Pending gateway / transfer checks', icon: CreditCard },
    { label: 'Failed Payments', value: String(stats.failedCount), sub: 'Recorded failed attempts', icon: XCircle },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-extrabold text-[30px] sm:text-[34px] tracking-tight text-text-primary">
          Payments
        </h1>
        <p className="text-[14px] text-text-secondary mt-1">
          Verify gateway payments, confirm bank transfers after checking your account, and keep an
          auditable payment record for every order.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="bg-white rounded-2xl border border-border-subtle shadow-card p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
                  {card.label}
                </p>
                <span className="w-9 h-9 rounded-xl bg-royal_purple-soft text-royal_purple flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <p className="font-display font-extrabold text-[26px] text-text-primary mt-2">{card.value}</p>
              <p className="text-[12px] text-text-secondary mt-0.5">{card.sub}</p>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-3 bg-white p-4 rounded-2xl border border-border-subtle shadow-card">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reference, order #, customer…"
            className="w-full h-10 pl-9 pr-3 text-[14px] border border-border-subtle rounded-xl focus:outline-none focus:border-royal_purple"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by payment status"
          className="h-10 px-3 rounded-xl border border-border-subtle text-[14px] bg-white"
        >
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="paid">Paid</option>
          <option value="failed">Failed</option>
          <option value="refunded">Refunded</option>
          <option value="abandoned">Abandoned</option>
        </select>
        <select
          value={providerFilter}
          onChange={(e) => setProviderFilter(e.target.value)}
          aria-label="Filter by provider"
          className="h-10 px-3 rounded-xl border border-border-subtle text-[14px] bg-white"
        >
          <option value="all">All Providers</option>
          <option value="paystack">Paystack</option>
          <option value="flutterwave">Flutterwave</option>
          <option value="bank_transfer">Bank Transfer</option>
          <option value="pay_on_delivery">Pay on Delivery</option>
          <option value="manual">Manual</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-border-subtle shadow-card overflow-x-auto">
        <table className="w-full text-left text-[14px] min-w-[980px]">
          <thead className="bg-background-lavender border-b border-border-subtle text-[11px] uppercase tracking-[0.08em] text-text-secondary">
            <tr>
              <th className="p-4">Date</th>
              <th className="p-4">Order</th>
              <th className="p-4">Provider / Reference</th>
              <th className="p-4">Amount</th>
              <th className="p-4">Status</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {loading ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-text-secondary">Loading payments…</td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-10 text-center text-text-secondary">
                  {payments.length === 0
                    ? 'No payment records yet. They are created automatically when customers check out.'
                    : 'No payments match your filters.'}
                </td>
              </tr>
            ) : (
              filtered.map((p) => {
                const order = orders[p.order_id];
                const badge = STATUS_BADGE[p.status] || STATUS_BADGE.pending;
                const transfer = getBankTransferDetails(p.metadata);
                const transferRef = transfer.transferReference;
                const transferPayer = transfer.payerName;
                const proofUrl = transfer.proofUrl;
                const isGateway = p.provider === 'paystack' || p.provider === 'flutterwave';
                return (
                  <tr key={p.id} className="align-top hover:bg-background-lavender/60">
                    <td className="p-4 text-text-secondary whitespace-nowrap">{formatDateTime(p.created_at)}</td>
                    <td className="p-4">
                      <p className="font-semibold text-royal_purple">{order?.order_number || '—'}</p>
                      <p className="text-[12px] text-text-secondary">{order?.email || '—'}</p>
                    </td>
                    <td className="p-4">
                      <p className="font-medium text-text-primary">{PROVIDER_LABEL[p.provider] || p.provider}</p>
                      <p className="text-[12px] text-text-secondary break-all">{p.reference}</p>
                      {transferPayer && <p className="text-[12px] text-text-secondary">Payer: {transferPayer}</p>}
                      {transferRef && <p className="text-[12px] text-text-secondary">Transfer ref: {transferRef}</p>}
                      {transfer.note && <p className="text-[12px] text-text-secondary">Note: {transfer.note}</p>}
                      {proofUrl && /^https?:\/\//i.test(proofUrl) && (
                        <a
                          href={proofUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[12px] font-semibold text-royal_purple hover:underline"
                        >
                          View receipt <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </td>
                    <td className="p-4 font-semibold whitespace-nowrap">
                      {formatCurrency(Number(p.amount))}
                      <span className="block text-[11px] text-text-secondary font-normal">{p.currency || 'NGN'}</span>
                    </td>
                    <td className="p-4">
                      <span className={`inline-flex px-2.5 py-1 rounded-full border text-[11px] font-semibold ${badge.className}`}>
                        {badge.label}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {p.status === 'pending' && isGateway && (
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={busyId !== null || order?.payment_status === 'paid'}
                            onClick={() =>
                              runAction(p, { action: 'verify_gateway' }, 'Payment verified with gateway.')
                            }
                          >
                            <RefreshCcw className="w-3.5 h-3.5" /> Verify
                          </Button>
                        )}
                        {p.status === 'pending' && !isGateway && (
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={busyId !== null || order?.payment_status === 'paid'}
                            onClick={() =>
                              runAction(
                                p,
                                { action: 'confirm_payment', payerName: transferPayer || p.payer_name || undefined },
                                'Payment confirmed and order finalised.',
                                `Confirm that ${formatCurrency(Number(p.amount))} has been received for ${order?.order_number || 'this order'}? This will finalise the order and reduce tracked stock.`
                              )
                            }
                          >
                            <BadgeCheck className="w-3.5 h-3.5" /> Confirm Received
                          </Button>
                        )}
                        {p.status === 'pending' && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId !== null}
                            onClick={() =>
                              runAction(
                                p,
                                { action: 'mark_failed', reason: 'Marked as failed by admin' },
                                'Payment marked as failed.',
                                'Mark this pending payment as failed?'
                              )
                            }
                          >
                            Mark Failed
                          </Button>
                        )}
                        {order?.id && (
                          <Link
                            href={`/admin/orders?order=${order.id}`}
                            className="inline-flex items-center h-9 px-3 rounded-xl border border-border-subtle text-[12.5px] font-semibold text-text-primary hover:border-royal_purple/40"
                          >
                            Order
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <p className="text-[12.5px] text-text-secondary leading-relaxed">
        Never confirm a payment just because a customer uploaded a receipt or says they paid. Verify
        the actual bank credit or gateway status first. Gateway payments are also verified
        automatically via webhooks and the confirmation page.
      </p>
    </div>
  );
}
