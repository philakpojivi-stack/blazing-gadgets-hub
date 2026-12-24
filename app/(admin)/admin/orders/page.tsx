'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import {
  BadgeCheck,
  Download,
  ExternalLink,
  ImageIcon,
  Printer,
  RefreshCcw,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/context/ToastContext';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { clearSession, readSession, writeSession } from '@/lib/admin-drafts';
import { useLocalFormDraft } from '@/hooks/useLocalFormDraft';
import { formatCurrency, formatDate, formatDateTime, getBankTransferDetails } from '@/lib/utils';
import type {
  DeliveryRecord,
  FulfillmentStatus,
  Order,
  OrderItem,
  OrderTimelineEntry,
  Payment,
} from '@/types';

const ORDER_OPEN_KEY = 'bg_session_admin_order_open';
const orderDraftKey = (id: string) => `bg_draft_v1_admin_order_fulfillment_${id}`;

interface OrderFulfillmentDraft {
  nextStatus: FulfillmentStatus;
  carrier: string;
  tracking: string;
  estimatedWindow: string;
  statusNote: string;
}

function orderFulfillmentBaseline(order: Order): OrderFulfillmentDraft {
  const delivery = Array.isArray(order.delivery) ? order.delivery[0] : order.delivery;
  return {
    nextStatus: order.fulfillment_status || 'pending',
    carrier: order.tracking_carrier || '',
    tracking: order.tracking_number || '',
    estimatedWindow: delivery?.estimated_delivery_window || '',
    statusNote: '',
  };
}

const PAYMENT_BADGE: Record<string, { label: string; className: string }> = {
  paid: { label: 'Paid', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  pending: { label: 'Awaiting Payment', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  failed: { label: 'Failed', className: 'bg-red-50 text-red-700 border-red-200' },
  refunded: { label: 'Refunded', className: 'bg-neutral-100 text-neutral-700 border-neutral-200' },
};

const FULFILLMENT_LABEL: Record<string, string> = {
  pending: 'Order Placed',
  confirmed: 'Confirmed',
  processing: 'Processing',
  dispatched: 'Dispatched',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  returned: 'Returned',
};

const FULFILLMENT_BADGE: Record<string, string> = {
  pending: 'bg-white text-text-secondary border-border-subtle',
  confirmed: 'bg-royal_purple-soft text-royal_purple border-royal_purple/20',
  processing: 'bg-royal_purple-soft text-royal_purple border-royal_purple/20',
  dispatched: 'bg-amber-50 text-amber-800 border-amber-200',
  delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  cancelled: 'bg-red-50 text-red-700 border-red-200',
  returned: 'bg-neutral-100 text-neutral-700 border-neutral-200',
};

const PROVIDER_LABEL: Record<string, string> = {
  paystack: 'Paystack',
  flutterwave: 'Flutterwave',
  bank_transfer: 'Bank Transfer',
  pay_on_delivery: 'Pay on Delivery',
  manual: 'Manual',
};

const STATUS_OPTIONS: FulfillmentStatus[] = [
  'pending',
  'confirmed',
  'processing',
  'dispatched',
  'delivered',
  'cancelled',
  'returned',
];

function csvCell(value: unknown): string {
  const s = String(value ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function AdminOrdersPage() {
  const { showToast } = useToast();
  const searchParams = useSearchParams();
  const focusOrderId = searchParams.get('order');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [paymentFilter, setPaymentFilter] = useState<string>('all');
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Order | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [nextStatus, setNextStatus] = useState<FulfillmentStatus>('confirmed');
  const [carrier, setCarrier] = useState('');
  const [tracking, setTracking] = useState('');
  const [estimatedWindow, setEstimatedWindow] = useState('');
  const [statusNote, setStatusNote] = useState('');

  const loadOrders = async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    const { data, error } = await supabase
      .from('orders')
      .select(
        '*, items:order_items(*), payments(*), timeline:order_timeline(*), delivery:delivery_records(*)'
      )
      .order('created_at', { ascending: false });
    if (error) {
      showToast('Could not load orders.', 'error');
    }
    setOrders((data ?? []) as Order[]);
    setLoading(false);
  };

  useEffect(() => {
    void loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeOrder = useMemo(
    () => orders.find((o) => o.id === activeOrderId) || null,
    [orders, activeOrderId]
  );

  // Keep in-progress fulfilment inputs per order in localStorage so a refresh
  // restores them (keyed by order, and the open order modal is reopened too).
  const fulfillmentDraft = useMemo<OrderFulfillmentDraft>(
    () => ({ nextStatus, carrier, tracking, estimatedWindow, statusNote }),
    [nextStatus, carrier, tracking, estimatedWindow, statusNote]
  );
  const orderDraft = useLocalFormDraft<OrderFulfillmentDraft>({
    storageKey: activeOrderId ? orderDraftKey(activeOrderId) : null,
    value: fulfillmentDraft,
    enabled: Boolean(activeOrder),
    isBlank: (value) =>
      !activeOrder ||
      JSON.stringify(value) === JSON.stringify(orderFulfillmentBaseline(activeOrder)),
    onRestore: (draft) => {
      setNextStatus(draft.nextStatus || 'pending');
      setCarrier(typeof draft.carrier === 'string' ? draft.carrier : '');
      setTracking(typeof draft.tracking === 'string' ? draft.tracking : '');
      setEstimatedWindow(typeof draft.estimatedWindow === 'string' ? draft.estimatedWindow : '');
      setStatusNote(typeof draft.statusNote === 'string' ? draft.statusNote : '');
    },
  });

  const openOrder = (order: Order) => {
    writeSession(ORDER_OPEN_KEY, { orderId: order.id });
    setActiveOrderId(order.id);
    setActionError(null);
    setNextStatus(order.fulfillment_status || 'pending');
    setCarrier(order.tracking_carrier || '');
    setTracking(order.tracking_number || '');
    setStatusNote('');
    setEstimatedWindow(
      (Array.isArray(order.delivery) ? order.delivery[0] : order.delivery)?.estimated_delivery_window ||
        ''
    );
  };

  const closeOrder = () => {
    clearSession(ORDER_OPEN_KEY);
    setActiveOrderId(null);
  };

  useEffect(() => {
    if (!focusOrderId || orders.length === 0) return;
    if (activeOrderId === focusOrderId) return;
    const match = orders.find((o) => o.id === focusOrderId);
    if (match) openOrder(match);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusOrderId, orders]);

  const orderRestoredRef = useRef(false);
  useEffect(() => {
    if (loading || orderRestoredRef.current) return;
    orderRestoredRef.current = true;
    if (focusOrderId) return;
    const openState = readSession<{ orderId: string }>(ORDER_OPEN_KEY);
    if (!openState?.orderId) return;
    const match = orders.find((o) => o.id === openState.orderId);
    if (match) openOrder(match);
    else clearSession(ORDER_OPEN_KEY);
    // Restore only once after the initial load finishes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, orders, focusOrderId]);

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.fulfillment_status !== statusFilter) return false;
      if (paymentFilter !== 'all' && o.payment_status !== paymentFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const haystack = [
          o.order_number,
          o.email,
          o.shipping_address?.full_name,
          o.shipping_address?.phone,
          o.payment_reference,
          o.tracking_number,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      }
      return true;
    });
  }, [orders, search, statusFilter, paymentFilter]);

  const runAction = async (
    order: Order,
    payload: Record<string, unknown>,
    successMessage: string,
    failedMessage: string
  ) => {
    setActionLoading(failedMessage + JSON.stringify(payload.action));
    setActionError(null);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || failedMessage);
      }
      showToast(
        data.status === 'already_paid' ? 'Payment was already confirmed.' : successMessage,
        'success'
      );
      await loadOrders();
      return data;
    } catch (err) {
      const message = err instanceof Error ? err.message : failedMessage;
      setActionError(message);
      showToast(message, 'error');
      return null;
    } finally {
      setActionLoading(null);
    }
  };

  const handleUpdateStatus = async (order: Order) => {
    if (nextStatus === order.fulfillment_status) {
      setActionError('Choose a different status to update this order.');
      return;
    }
    if (
      (nextStatus === 'cancelled' || nextStatus === 'returned') &&
      !window.confirm(
        `Mark ${order.order_number} as ${nextStatus}? Stock for paid orders will be restored automatically.`
      )
    ) {
      return;
    }
    const data = await runAction(
      order,
      {
        action: 'update_fulfillment',
        status: nextStatus,
        carrier,
        tracking,
        estimatedWindow,
        note: statusNote,
      },
      `Order status updated to ${FULFILLMENT_LABEL[nextStatus] || nextStatus}.`,
      'Could not update order status.'
    );
    if (data) orderDraft.clearStoredDraft();
  };

  const isDeletableOrder = (order: Order) =>
    order.payment_status !== 'paid' || order.fulfillment_status === 'cancelled';

  const handleDeleteOrder = async (order: Order) => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not delete order.');
      }
      setOrders((prev) => prev.filter((o) => o.id !== order.id));
      if (activeOrderId === order.id) closeOrder();
      setDeleteTarget(null);
      showToast(`Deleted order ${order.order_number}.`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete order.', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Order Number',
      'Order Date',
      'Customer',
      'Email',
      'Phone',
      'State',
      'City',
      'Subtotal',
      'Discount',
      'Delivery',
      'Total',
      'Payment Status',
      'Payment Provider',
      'Payment Reference',
      'Fulfillment Status',
      'Shipping Method',
      'Tracking Carrier',
      'Tracking Number',
    ].join(',');

    const rows = filtered.map((o) => {
      const addr = o.shipping_address || ({} as Order['shipping_address']);
      return [
        o.order_number,
        new Date(o.created_at).toISOString(),
        addr.full_name || '',
        o.email,
        addr.phone || '',
        addr.state || '',
        addr.city || '',
        o.subtotal,
        o.discount_amount,
        o.shipping_cost,
        o.total,
        o.payment_status,
        o.payment_provider || '',
        o.payment_reference || '',
        o.fulfillment_status,
        o.shipping_method,
        o.tracking_carrier || '',
        o.tracking_number || '',
      ]
        .map(csvCell)
        .join(',');
    });

    const blob = new Blob([`${header}\n${rows.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `blazing-gadgets-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const printInvoice = (order: Order) => {
    const items = (order.items ?? []) as OrderItem[];
    const addr = order.shipping_address || ({} as Order['shipping_address']);
    const rows = items
      .map(
        (item) => `<tr>
          <td>${escapeHtml(item.title)}${item.variant_info ? `<br><small>${escapeHtml(Object.values(item.variant_info).join(' / '))}</small>` : ''}</td>
          <td style="text-align:center">${escapeHtml(item.quantity)}</td>
          <td style="text-align:right">${escapeHtml(formatCurrency(Number(item.unit_price)))}</td>
          <td style="text-align:right">${escapeHtml(formatCurrency(Number(item.line_total)))}</td>
        </tr>`
      )
      .join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${escapeHtml(order.order_number)}</title>
      <style>
        body{font-family:Inter,Arial,sans-serif;color:#1F1B24;padding:32px;max-width:820px;margin:0 auto;}
        h1{color:#5B2E91;margin:0 0 4px;font-size:24px;}
        .muted{color:#6B6475;font-size:12px;}
        .row{display:flex;justify-content:space-between;gap:24px;margin:24px 0;}
        table{width:100%;border-collapse:collapse;margin-top:16px;font-size:13px;}
        th,td{border-bottom:1px solid #E7E1F0;padding:10px 8px;text-align:left;vertical-align:top;}
        th{background:#F8F6FB;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#6B6475;}
        .totals{margin-left:auto;width:280px;font-size:13px;margin-top:16px;}
        .totals div{display:flex;justify-content:space-between;padding:5px 0;}
        .totals .grand{font-weight:700;font-size:16px;border-top:1px solid #1F1B24;margin-top:6px;padding-top:8px;}
        .badge{display:inline-block;padding:3px 10px;border-radius:999px;background:#F1EBF8;color:#5B2E91;font-size:11px;font-weight:600;text-transform:uppercase;}
        @media print { body{padding:0;} }
      </style></head><body>
      <div style="display:flex;justify-content:space-between;align-items:flex-start;">
        <div><h1>Blazing Gadgets Hub</h1><div class="muted">Smart Tech. Better Life.</div><div class="muted">blazinggadgetshub.com.ng</div></div>
        <div style="text-align:right"><strong>INVOICE</strong><div class="muted">${escapeHtml(order.order_number)}</div><div class="muted">${escapeHtml(formatDate(order.created_at))}</div><span class="badge">${escapeHtml(PAYMENT_BADGE[order.payment_status]?.label || order.payment_status)}</span></div>
      </div>
      <div class="row">
        <div><div class="muted" style="text-transform:uppercase;font-size:10px;letter-spacing:.08em;margin-bottom:4px;">Bill To</div>
          <strong>${escapeHtml(addr.full_name || 'Customer')}</strong><br>${escapeHtml(order.email)}<br>${escapeHtml(addr.phone || '')}<br>
          ${escapeHtml(addr.address_line1 || '')}${addr.address_line2 ? `<br>${escapeHtml(addr.address_line2)}` : ''}<br>
          ${escapeHtml([addr.city, addr.lga, addr.state].filter(Boolean).join(', '))}
        </div>
        <div style="text-align:right"><div class="muted" style="text-transform:uppercase;font-size:10px;letter-spacing:.08em;margin-bottom:4px;">Delivery &amp; Payment</div>
          ${escapeHtml(order.shipping_method)}<br>
          ${escapeHtml(PROVIDER_LABEL[order.payment_provider || ''] || order.payment_provider || '—')}<br>
          ${order.payment_reference ? `<span class="muted">Ref: ${escapeHtml(order.payment_reference)}</span>` : ''}
        </div>
      </div>
      <table><thead><tr><th>Item</th><th style="text-align:center">Qty</th><th style="text-align:right">Unit Price</th><th style="text-align:right">Line Total</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="totals">
        <div><span>Subtotal</span><span>${escapeHtml(formatCurrency(Number(order.subtotal)))}</span></div>
        ${Number(order.discount_amount) > 0 ? `<div><span>Discount${order.coupon_code ? ` (${escapeHtml(order.coupon_code)})` : ''}</span><span>-${escapeHtml(formatCurrency(Number(order.discount_amount)))}</span></div>` : ''}
        <div><span>Delivery</span><span>${Number(order.shipping_cost) === 0 ? 'Free' : escapeHtml(formatCurrency(Number(order.shipping_cost)))}</span></div>
        ${Number(order.tax_amount) > 0 ? `<div><span>Tax</span><span>${escapeHtml(formatCurrency(Number(order.tax_amount)))}</span></div>` : ''}
        <div class="grand"><span>Total</span><span>${escapeHtml(formatCurrency(Number(order.total)))}</span></div>
      </div>
      <p class="muted" style="margin-top:32px;">Thank you for shopping with Blazing Gadgets Hub. For support, call 07068591426 or send a WhatsApp message to 08155226707 with your order number.</p>
      </body></html>`;

    const w = window.open('', '_blank', 'width=900,height=700');
    if (!w) {
      showToast('Please allow pop-ups to print the invoice.', 'error');
      return;
    }
    w.document.open();
    w.document.write(html);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 300);
  };

  const latestPayment = (order: Order): Payment | null => {
    const payments = (order.payments ?? []) as Payment[];
    return [...payments].sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0] || null;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-[30px] sm:text-[34px] tracking-tight text-text-primary">
            Orders
          </h1>
          <p className="text-[14px] text-text-secondary mt-1">
            Verify payments, manage fulfilment, tracking, cancellations, refunds and invoices.
          </p>
        </div>
        <Button variant="outline" onClick={handleExportCsv} disabled={filtered.length === 0}>
          <Download className="w-4 h-4" />
          Export CSV ({filtered.length})
        </Button>
      </div>

      <div className="flex flex-wrap gap-3 bg-white p-4 rounded-2xl border border-border-subtle shadow-card">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, customer, email, phone, reference…"
            className="w-full h-10 pl-9 pr-3 text-[14px] border border-border-subtle rounded-xl focus:outline-none focus:border-royal_purple"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by fulfilment status"
          className="h-10 px-3 rounded-xl border border-border-subtle text-[14px] bg-white"
        >
          <option value="all">All Fulfilment Statuses</option>
          {STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {FULFILLMENT_LABEL[st]}
            </option>
          ))}
        </select>
        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          aria-label="Filter by payment status"
          className="h-10 px-3 rounded-xl border border-border-subtle text-[14px] bg-white"
        >
          <option value="all">All Payment Statuses</option>
          <option value="pending">Awaiting Payment</option>
          <option value="paid">Paid</option>
          <option value="failed">Failed</option>
          <option value="refunded">Refunded</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-border-subtle shadow-card overflow-x-auto">
        <table className="w-full text-left text-[14px] min-w-[860px]">
          <thead className="bg-background-lavender border-b border-border-subtle text-[11px] uppercase tracking-[0.08em] text-text-secondary">
            <tr>
              <th className="p-4">Order #</th>
              <th className="p-4">Date</th>
              <th className="p-4">Customer</th>
              <th className="p-4">Total</th>
              <th className="p-4">Payment</th>
              <th className="p-4">Fulfilment</th>
              <th className="p-4 text-right">Manage</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {loading ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-text-secondary">
                  Loading orders…
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-10 text-center text-text-secondary">
                  {orders.length === 0
                    ? 'No orders yet. New orders will appear here as soon as customers check out.'
                    : 'No orders match your filters.'}
                </td>
              </tr>
            ) : (
              filtered.map((order) => {
                const payBadge = PAYMENT_BADGE[order.payment_status] || PAYMENT_BADGE.pending;
                const addr = order.shipping_address || ({} as Order['shipping_address']);
                return (
                  <tr key={order.id} className="hover:bg-background-lavender/60">
                    <td className="p-4">
                      <button
                        type="button"
                        onClick={() => openOrder(order)}
                        className="font-semibold text-royal_purple hover:underline cursor-pointer"
                      >
                        {order.order_number}
                      </button>
                    </td>
                    <td className="p-4 text-text-secondary whitespace-nowrap">
                      {formatDate(order.created_at)}
                    </td>
                    <td className="p-4">
                      <p className="font-medium text-text-primary">{addr.full_name || 'Guest'}</p>
                      <p className="text-[12px] text-text-secondary">{order.email}</p>
                    </td>
                    <td className="p-4 font-semibold">{formatCurrency(Number(order.total))}</td>
                    <td className="p-4">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full border text-[11px] font-semibold whitespace-nowrap ${payBadge.className}`}
                      >
                        {payBadge.label}
                      </span>
                    </td>
                    <td className="p-4">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full border text-[11px] font-semibold whitespace-nowrap ${
                          FULFILLMENT_BADGE[order.fulfillment_status] ||
                          'bg-white text-text-secondary border-border-subtle'
                        }`}
                      >
                        {FULFILLMENT_LABEL[order.fulfillment_status] || order.fulfillment_status}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button size="sm" variant="outline" onClick={() => openOrder(order)}>
                          Inspect
                        </Button>
                        {isDeletableOrder(order) && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(order)}
                            title="Delete unsuccessful or test order"
                            aria-label={`Delete order ${order.order_number}`}
                            className="p-2 rounded-lg text-text-secondary hover:text-destructive hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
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

      <Modal
        isOpen={Boolean(activeOrder)}
        onClose={closeOrder}
        title={`Order ${activeOrder?.order_number || ''}`}
        maxWidthClass="max-w-3xl"
      >
        {activeOrder && (
          <div className="space-y-6 max-h-[75vh] overflow-y-auto pr-1">
            {/* Header badges */}
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex px-3 py-1 rounded-full border text-[12px] font-semibold ${
                  (PAYMENT_BADGE[activeOrder.payment_status] || PAYMENT_BADGE.pending).className
                }`}
              >
                {(PAYMENT_BADGE[activeOrder.payment_status] || PAYMENT_BADGE.pending).label}
              </span>
              <span
                className={`inline-flex px-3 py-1 rounded-full border text-[12px] font-semibold ${
                  FULFILLMENT_BADGE[activeOrder.fulfillment_status] ||
                  'bg-white text-text-secondary border-border-subtle'
                }`}
              >
                {FULFILLMENT_LABEL[activeOrder.fulfillment_status] ||
                  activeOrder.fulfillment_status}
              </span>
              <span className="text-[12px] text-text-secondary">
                Placed {formatDateTime(activeOrder.created_at)}
              </span>
            </div>

            {actionError && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 p-3 text-[13px] text-red-700"
              >
                {actionError}
              </div>
            )}

            {/* Customer & address */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
              <div className="p-4 rounded-xl bg-background-lavender">
                <p className="text-[11px] uppercase tracking-wider text-text-secondary mb-1.5">
                  Customer &amp; Delivery Address
                </p>
                <p className="font-semibold text-[14px]">
                  {activeOrder.shipping_address?.full_name || 'Guest'}
                </p>
                <p className="text-text-secondary">{activeOrder.email}</p>
                {activeOrder.shipping_address?.phone && (
                  <p className="text-text-secondary">{activeOrder.shipping_address.phone}</p>
                )}
                <p className="mt-1.5">{activeOrder.shipping_address?.address_line1}</p>
                {activeOrder.shipping_address?.address_line2 && (
                  <p>{activeOrder.shipping_address.address_line2}</p>
                )}
                <p>
                  {[
                    activeOrder.shipping_address?.city,
                    activeOrder.shipping_address?.lga,
                    activeOrder.shipping_address?.state,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </p>
                {activeOrder.shipping_address?.delivery_instructions && (
                  <p className="text-[12px] text-text-secondary mt-1.5">
                    Note: {activeOrder.shipping_address.delivery_instructions}
                  </p>
                )}
              </div>

              <div className="p-4 rounded-xl bg-background-lavender space-y-1.5">
                <p className="text-[11px] uppercase tracking-wider text-text-secondary mb-1.5">
                  Payment &amp; Delivery Method
                </p>
                <p>
                  <span className="text-text-secondary">Method: </span>
                  {PROVIDER_LABEL[activeOrder.payment_provider || ''] ||
                    activeOrder.payment_provider ||
                    '—'}
                </p>
                <p>
                  <span className="text-text-secondary">Reference: </span>
                  <span className="break-all">
                    {activeOrder.payment_reference ||
                      latestPayment(activeOrder)?.reference ||
                      '—'}
                  </span>
                </p>
                <p>
                  <span className="text-text-secondary">Delivery: </span>
                  {activeOrder.shipping_method}
                </p>
                {activeOrder.tracking_carrier && (
                  <p>
                    <span className="text-text-secondary">Carrier: </span>
                    {activeOrder.tracking_carrier}
                  </p>
                )}
                {activeOrder.tracking_number && (
                  <p>
                    <span className="text-text-secondary">Tracking: </span>
                    {activeOrder.tracking_number}
                  </p>
                )}
                {activeOrder.notes && (
                  <p className="text-[12px] text-text-secondary pt-1">Note: {activeOrder.notes}</p>
                )}
              </div>
            </div>

            {/* Items */}
            <div>
              <h3 className="font-display font-bold text-[16px] text-text-primary mb-2">Items</h3>
              <div className="border border-border-subtle rounded-xl divide-y divide-border-subtle">
                {((activeOrder.items ?? []) as OrderItem[]).map((item) => (
                  <div key={item.id} className="flex items-center gap-3 p-3">
                    <div className="relative w-11 h-11 rounded-lg overflow-hidden bg-soft_lavender_grey shrink-0 flex items-center justify-center">
                      {item.image_url ? (
                        <Image src={item.image_url} alt={item.title} fill sizes="44px" className="object-cover" />
                      ) : (
                        <ImageIcon className="w-4 h-4 text-text-secondary/50" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13.5px] font-semibold text-text-primary line-clamp-2">
                        {item.title}
                      </p>
                      <p className="text-[12px] text-text-secondary">
                        Qty {item.quantity} × {formatCurrency(Number(item.unit_price))}
                        {item.variant_info
                          ? ` · ${Object.values(item.variant_info).join(' / ')}`
                          : ''}
                      </p>
                    </div>
                    <span className="text-[13.5px] font-semibold shrink-0">
                      {formatCurrency(Number(item.line_total))}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-3 ml-auto w-full sm:w-72 text-[13px] space-y-1.5">
                <div className="flex justify-between text-text-secondary">
                  <span>Subtotal</span>
                  <span className="text-text-primary">{formatCurrency(Number(activeOrder.subtotal))}</span>
                </div>
                {Number(activeOrder.discount_amount) > 0 && (
                  <div className="flex justify-between text-success">
                    <span>Discount{activeOrder.coupon_code ? ` (${activeOrder.coupon_code})` : ''}</span>
                    <span>-{formatCurrency(Number(activeOrder.discount_amount))}</span>
                  </div>
                )}
                <div className="flex justify-between text-text-secondary">
                  <span>Delivery</span>
                  <span className="text-text-primary">
                    {Number(activeOrder.shipping_cost) === 0
                      ? 'Free'
                      : formatCurrency(Number(activeOrder.shipping_cost))}
                  </span>
                </div>
                {Number(activeOrder.tax_amount) > 0 && (
                  <div className="flex justify-between text-text-secondary">
                    <span>Tax</span>
                    <span className="text-text-primary">
                      {formatCurrency(Number(activeOrder.tax_amount))}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-[16px] font-bold pt-2 border-t border-border-subtle">
                  <span>Total</span>
                  <span>{formatCurrency(Number(activeOrder.total))}</span>
                </div>
              </div>
            </div>

            {/* Bank transfer submission details */}
            {(() => {
              const payment = latestPayment(activeOrder);
              const transfer = getBankTransferDetails(payment?.metadata);
              if (!transfer.transferReference && !transfer.payerName && !transfer.proofUrl) {
                return null;
              }
              return (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-[13px] space-y-1">
                  <p className="font-semibold text-amber-900">Bank Transfer Details Submitted</p>
                  {transfer.payerName && <p>Payer name: {transfer.payerName}</p>}
                  {transfer.transferReference && (
                    <p>Transfer reference: {transfer.transferReference}</p>
                  )}
                  {transfer.note && <p>Note: {transfer.note}</p>}
                  {transfer.proofUrl && /^https?:\/\//i.test(transfer.proofUrl) && (
                    <a
                      href={transfer.proofUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-royal_purple hover:underline"
                    >
                      View payment receipt <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {transfer.submittedAt && (
                    <p className="text-[11px] text-amber-800">
                      Submitted {formatDateTime(transfer.submittedAt)}
                    </p>
                  )}
                </div>
              );
            })()}

            {/* Payment actions */}
            <div className="rounded-xl border border-border-subtle p-4 space-y-3">
              <h3 className="font-display font-bold text-[16px] text-text-primary">
                Payment Verification
              </h3>
              <p className="text-[12.5px] text-text-secondary leading-relaxed">
                Verify the transfer or gateway status before confirming. Confirming payment
                finalises the order, reduces tracked stock once and creates supplier procurement
                records for supplier-sourced items.
              </p>
              <div className="flex flex-wrap gap-2">
                {activeOrder.payment_status !== 'paid' &&
                  (activeOrder.payment_provider === 'paystack' ||
                    activeOrder.payment_provider === 'flutterwave') && (
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={actionLoading !== null}
                      onClick={() =>
                        runAction(
                          activeOrder,
                          { action: 'verify_gateway' },
                          'Payment verified with gateway.',
                          'Gateway verification did not confirm payment.'
                        )
                      }
                    >
                      <RefreshCcw className="w-4 h-4" /> Verify with Gateway
                    </Button>
                  )}
                {activeOrder.payment_status !== 'paid' &&
                  activeOrder.payment_provider !== 'paystack' &&
                  activeOrder.payment_provider !== 'flutterwave' && (
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={actionLoading !== null}
                      onClick={() => {
                        if (
                          !window.confirm(
                            `Confirm that payment of ${formatCurrency(
                              Number(activeOrder.total)
                            )} has been received for ${activeOrder.order_number}?`
                          )
                        ) {
                          return;
                        }
                        void runAction(
                          activeOrder,
                          { action: 'confirm_payment' },
                          'Payment confirmed and order finalised.',
                          'Could not confirm payment.'
                        );
                      }}
                    >
                      <BadgeCheck className="w-4 h-4" /> Confirm Payment Received
                    </Button>
                  )}
                {activeOrder.payment_status === 'pending' &&
                  (activeOrder.payments ?? []).length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={actionLoading !== null}
                      onClick={() => {
                        if (
                          !window.confirm(
                            `Mark the pending payment for ${activeOrder.order_number} as failed?`
                          )
                        ) {
                          return;
                        }
                        void runAction(
                          activeOrder,
                          { action: 'mark_failed', reason: 'Marked as failed by admin' },
                          'Payment marked as failed.',
                          'Could not mark payment as failed.'
                        );
                      }}
                    >
                      <XCircle className="w-4 h-4" /> Mark Payment Failed
                    </Button>
                  )}
                {activeOrder.payment_status === 'paid' && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={actionLoading !== null}
                    onClick={() => {
                      if (
                        !window.confirm(
                          'Record this order as refunded? Issue the actual refund through your payment provider or bank first. This only records it in the store.'
                        )
                      ) {
                        return;
                      }
                      void runAction(
                        activeOrder,
                        { action: 'refund', note: 'Refund recorded by admin.' },
                        'Order marked as refunded.',
                        'Could not record refund.'
                      );
                    }}
                  >
                    Record Refund
                  </Button>
                )}
              </div>
            </div>

            {/* Fulfilment controls */}
            <div className="rounded-xl border border-border-subtle p-4 space-y-3">
              <h3 className="font-display font-bold text-[16px] text-text-primary">
                Fulfilment &amp; Delivery
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="order-next-status" className="block text-[12px] font-medium text-text-primary mb-1">
                    New Status
                  </label>
                  <select
                    id="order-next-status"
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as FulfillmentStatus)}
                    className="w-full h-10 px-3 rounded-lg border border-border-subtle text-[13px] bg-white"
                  >
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {FULFILLMENT_LABEL[st]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="order-window" className="block text-[12px] font-medium text-text-primary mb-1">
                    Delivery Window Note (optional)
                  </label>
                  <input
                    id="order-window"
                    type="text"
                    value={estimatedWindow}
                    onChange={(e) => setEstimatedWindow(e.target.value)}
                    placeholder="e.g. 2–4 working days after dispatch"
                    className="w-full h-10 px-3 rounded-lg border border-border-subtle text-[13px]"
                  />
                </div>
                <div>
                  <label htmlFor="order-carrier" className="block text-[12px] font-medium text-text-primary mb-1">
                    Carrier / Dispatch Partner
                  </label>
                  <input
                    id="order-carrier"
                    type="text"
                    value={carrier}
                    onChange={(e) => setCarrier(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-border-subtle text-[13px]"
                  />
                </div>
                <div>
                  <label htmlFor="order-tracking" className="block text-[12px] font-medium text-text-primary mb-1">
                    Tracking Number
                  </label>
                  <input
                    id="order-tracking"
                    type="text"
                    value={tracking}
                    onChange={(e) => setTracking(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-border-subtle text-[13px]"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="order-status-note" className="block text-[12px] font-medium text-text-primary mb-1">
                  Timeline Note (optional, shown to customer)
                </label>
                <input
                  id="order-status-note"
                  type="text"
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-border-subtle text-[13px]"
                />
              </div>
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  size="sm"
                  disabled={actionLoading !== null}
                  onClick={() => handleUpdateStatus(activeOrder)}
                >
                  Update Order Status
                </Button>
              </div>
            </div>

            {/* Timeline */}
            <div>
              <h3 className="font-display font-bold text-[16px] text-text-primary mb-2">
                Order Timeline
              </h3>
              {(activeOrder.timeline ?? []).length === 0 ? (
                <p className="text-[13px] text-text-secondary">No timeline entries.</p>
              ) : (
                <ol className="space-y-3">
                  {[...((activeOrder.timeline ?? []) as OrderTimelineEntry[])]
                    .sort((a, b) => (a.created_at < b.created_at ? -1 : 1))
                    .map((entry) => (
                      <li key={entry.id} className="flex gap-2.5 text-[13px]">
                        <span className="mt-1.5 w-2 h-2 rounded-full bg-royal_purple shrink-0" />
                        <div>
                          <p className="font-semibold text-text-primary capitalize">
                            {(entry.status || '').replace(/_/g, ' ')}
                          </p>
                          {entry.note && <p className="text-text-secondary">{entry.note}</p>}
                          <p className="text-[11px] text-text-secondary">
                            {formatDateTime(entry.created_at)}
                          </p>
                        </div>
                      </li>
                    ))}
                </ol>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border-subtle">
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => printInvoice(activeOrder)}>
                  <Printer className="w-4 h-4" /> Print Invoice
                </Button>
                {isDeletableOrder(activeOrder) && (
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => setDeleteTarget(activeOrder)}
                  >
                    <Trash2 className="w-4 h-4" /> Delete Order
                  </Button>
                )}
              </div>
              <Button variant="ghost" size="sm" onClick={closeOrder}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Delete Order"
      >
        <p className="text-[14px] text-text-secondary mb-6 leading-relaxed">
          Are you sure you want to permanently delete{' '}
          <strong className="text-text-primary">{deleteTarget?.order_number}</strong>? This
          removes the unsuccessful or test order and its payment/timeline records.
        </p>
        <div className="flex justify-end gap-3">
          <Button variant="outline" disabled={deleting} onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            isLoading={deleting}
            onClick={() => deleteTarget && void handleDeleteOrder(deleteTarget)}
          >
            Delete Permanently
          </Button>
        </div>
      </Modal>
    </div>
  );
}
