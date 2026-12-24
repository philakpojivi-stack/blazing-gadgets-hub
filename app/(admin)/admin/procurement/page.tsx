'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Boxes,
  Download,
  Edit3,
  PackageCheck,
  Search,
  Truck,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/context/ToastContext';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { clearSession, readSession, writeSession } from '@/lib/admin-drafts';
import { useLocalFormDraft } from '@/hooks/useLocalFormDraft';
import { formatCurrency, formatDate, formatDateTime } from '@/lib/utils';
import type { ProcurementRecord, ProcurementStatus } from '@/types';

interface SupplierLite {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  whatsapp: string | null;
}

interface ProductLite {
  id: string;
  title: string;
  sku: string | null;
}

interface OrderLite {
  id: string;
  order_number: string;
}

const STATUS_OPTIONS: Array<{ value: ProcurementStatus; label: string }> = [
  { value: 'pending', label: 'Pending' },
  { value: 'ordered', label: 'Ordered' },
  { value: 'awaiting_delivery', label: 'Awaiting Delivery' },
  { value: 'received', label: 'Received' },
  { value: 'cancelled', label: 'Cancelled' },
];

const STATUS_STYLE: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  ordered: 'bg-royal_purple-soft text-royal_purple border-royal_purple/20',
  awaiting_delivery: 'bg-sky-50 text-sky-800 border-sky-200',
  received: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  cancelled: 'bg-neutral-100 text-neutral-700 border-neutral-200',
};

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pending',
  ordered: 'Ordered',
  awaiting_delivery: 'Awaiting Delivery',
  received: 'Received',
  cancelled: 'Cancelled',
};

type EditableRecord = {
  procurement_status: ProcurementStatus;
  tracking_number: string;
  expected_date: string;
  received_at: string;
  notes: string;
  supplier_cost: string;
  direct_cost: string;
};

const PROC_OPEN_KEY = 'bg_session_admin_procurement_open';
const procDraftKey = (id: string) => `bg_draft_v1_admin_procurement_${id}`;

const EMPTY_PROC_FORM: EditableRecord = {
  procurement_status: 'pending',
  tracking_number: '',
  expected_date: '',
  received_at: '',
  notes: '',
  supplier_cost: '0',
  direct_cost: '0',
};

function dateInputValue(value: string | null): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function editableFromRecord(record: ProcurementRecord): EditableRecord {
  return {
    procurement_status: record.procurement_status,
    tracking_number: record.tracking_number || '',
    expected_date: dateInputValue(record.expected_date),
    received_at: record.received_at || '',
    notes: record.notes || '',
    supplier_cost: String(record.supplier_cost ?? 0),
    direct_cost: String(record.direct_cost ?? 0),
  };
}

function csvCell(value: unknown): string {
  const s = String(value ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function AdminProcurementPage() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState<ProcurementRecord[]>([]);
  const [suppliers, setSuppliers] = useState<Record<string, SupplierLite>>({});
  const [products, setProducts] = useState<Record<string, ProductLite>>({});
  const [orders, setOrders] = useState<Record<string, OrderLite>>({});
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [editing, setEditing] = useState<ProcurementRecord | null>(null);
  const [form, setForm] = useState<EditableRecord | null>(null);
  const [saving, setSaving] = useState(false);

  // Keep the open procurement edit form (and which record was open) across
  // refreshes. A restored draft is reapplied when the modal reopens.
  const procDraft = useLocalFormDraft<EditableRecord>({
    storageKey: editing ? procDraftKey(editing.id) : null,
    value: form ?? EMPTY_PROC_FORM,
    enabled: Boolean(editing && form),
    isBlank: (value) =>
      !editing || JSON.stringify(value) === JSON.stringify(editableFromRecord(editing)),
    onRestore: (draft) => setForm({ ...EMPTY_PROC_FORM, ...draft }),
  });

  const loadData = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    const { data, error } = await supabase
      .from('procurement_records')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) showToast('Could not load procurement records.', 'error');
    const list = (data ?? []) as ProcurementRecord[];
    setRecords(list);

    // Reopen the record edit modal that was open before a refresh, if any.
    const openState = readSession<{ recordId: string }>(PROC_OPEN_KEY);
    if (openState?.recordId) {
      const target = list.find((r) => r.id === openState.recordId);
      if (target) {
        setEditing(target);
        setForm(editableFromRecord(target));
      } else {
        clearSession(PROC_OPEN_KEY);
      }
    }

    const supplierIds = Array.from(new Set(list.map((r) => r.supplier_id).filter(Boolean))) as string[];
    const productIds = Array.from(new Set(list.map((r) => r.product_id).filter(Boolean))) as string[];
    const orderIds = Array.from(new Set(list.map((r) => r.order_id).filter(Boolean))) as string[];

    const [supRes, prodRes, ordRes] = await Promise.all([
      supplierIds.length
        ? supabase.from('suppliers').select('id, name, phone, email, whatsapp').in('id', supplierIds)
        : Promise.resolve({ data: [] }),
      productIds.length
        ? supabase.from('products').select('id, title, sku').in('id', productIds)
        : Promise.resolve({ data: [] }),
      orderIds.length
        ? supabase.from('orders').select('id, order_number').in('id', orderIds)
        : Promise.resolve({ data: [] }),
    ]);

    const supMap: Record<string, SupplierLite> = {};
    ((supRes.data ?? []) as SupplierLite[]).forEach((s) => {
      supMap[s.id] = s;
    });
    const prodMap: Record<string, ProductLite> = {};
    ((prodRes.data ?? []) as ProductLite[]).forEach((p) => {
      prodMap[p.id] = p;
    });
    const ordMap: Record<string, OrderLite> = {};
    ((ordRes.data ?? []) as OrderLite[]).forEach((o) => {
      ordMap[o.id] = o;
    });
    setSuppliers(supMap);
    setProducts(prodMap);
    setOrders(ordMap);
    setLoading(false);
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    const active = records.filter((r) => r.procurement_status !== 'cancelled');
    return {
      total: records.length,
      open: records.filter((r) => ['pending', 'ordered', 'awaiting_delivery'].includes(r.procurement_status)).length,
      received: records.filter((r) => r.procurement_status === 'received').length,
      committedCost: active.reduce((sum, r) => sum + Number(r.supplier_cost || 0) + Number(r.direct_cost || 0), 0),
    };
  }, [records]);

  const filtered = useMemo(() => {
    return records.filter((r) => {
      if (statusFilter !== 'all' && r.procurement_status !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      const haystack = [
        r.procurement_reference,
        r.tracking_number,
        r.notes,
        suppliers[r.supplier_id || '']?.name,
        products[r.product_id || '']?.title,
        orders[r.order_id || '']?.order_number,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [records, search, statusFilter, suppliers, products, orders]);

  const openEdit = (record: ProcurementRecord) => {
    writeSession(PROC_OPEN_KEY, { recordId: record.id });
    setEditing(record);
    setForm(editableFromRecord(record));
  };

  const closeEdit = (discardDraft = false) => {
    if (discardDraft) procDraft.clearStoredDraft();
    clearSession(PROC_OPEN_KEY);
    setEditing(null);
    setForm(null);
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !form) return;
    if (!isSupabaseConfigured()) return;
    const supplierCost = Number(form.supplier_cost);
    const directCost = Number(form.direct_cost);
    if (!Number.isFinite(supplierCost) || supplierCost < 0 || !Number.isFinite(directCost) || directCost < 0) {
      showToast('Enter valid supplier and direct costs.', 'error');
      return;
    }
    setSaving(true);
    try {
      const supabase = createClient();
      const receivedAt =
        form.procurement_status === 'received'
          ? form.received_at || new Date().toISOString()
          : form.received_at || null;
      const { error } = await supabase
        .from('procurement_records')
        .update({
          procurement_status: form.procurement_status,
          tracking_number: form.tracking_number.trim() || null,
          expected_date: form.expected_date || null,
          received_at: receivedAt,
          notes: form.notes.trim() || null,
          supplier_cost: supplierCost,
          direct_cost: directCost,
          updated_at: new Date().toISOString(),
        })
        .eq('id', editing.id);
      if (error) throw error;
      showToast('Procurement record updated', 'success');
      procDraft.clearStoredDraft();
      clearSession(PROC_OPEN_KEY);
      setEditing(null);
      setForm(null);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update record.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const quickStatus = async (record: ProcurementRecord, status: ProcurementStatus) => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    const { error } = await supabase
      .from('procurement_records')
      .update({
        procurement_status: status,
        received_at: status === 'received' ? record.received_at || new Date().toISOString() : record.received_at,
        updated_at: new Date().toISOString(),
      })
      .eq('id', record.id);
    if (error) {
      showToast(error.message || 'Could not update status.', 'error');
      return;
    }
    showToast(`Marked ${STATUS_LABEL[status]}`, 'success');
    await loadData();
  };

  const exportCsv = () => {
    const header = [
      'Procurement Reference',
      'Status',
      'Product',
      'Supplier',
      'Order Number',
      'Quantity',
      'Supplier Cost',
      'Direct Cost',
      'Total Cost',
      'Tracking Number',
      'Expected Date',
      'Received At',
      'Notes',
      'Created',
    ].join(',');
    const rows = filtered.map((r) =>
      [
        r.procurement_reference,
        r.procurement_status,
        products[r.product_id || '']?.title || '',
        suppliers[r.supplier_id || '']?.name || '',
        orders[r.order_id || '']?.order_number || '',
        r.quantity,
        r.supplier_cost,
        r.direct_cost,
        Number(r.supplier_cost || 0) + Number(r.direct_cost || 0),
        r.tracking_number || '',
        r.expected_date || '',
        r.received_at ? new Date(r.received_at).toISOString() : '',
        r.notes || '',
        new Date(r.created_at).toISOString(),
      ]
        .map(csvCell)
        .join(',')
    );
    const blob = new Blob([`${header}\n${rows.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `blazing-gadgets-procurement-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const cards = [
    { label: 'Procurement Records', value: String(stats.total), icon: Boxes },
    { label: 'Open / In Progress', value: String(stats.open), icon: Truck },
    { label: 'Received', value: String(stats.received), icon: PackageCheck },
    { label: 'Committed Cost', value: formatCurrency(stats.committedCost), icon: Boxes },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-[30px] sm:text-[34px] tracking-tight text-text-primary">
            Procurement
          </h1>
          <p className="text-[14px] text-text-secondary mt-1">
            Track supplier orders created automatically for paid orders containing supplier-sourced
            items. Cost data is private and admin-only.
          </p>
        </div>
        <Button variant="outline" onClick={exportCsv} disabled={filtered.length === 0}>
          <Download className="w-4 h-4" /> Export CSV ({filtered.length})
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="bg-white rounded-2xl border border-border-subtle shadow-card p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
                  {card.label}
                </p>
                <span className="w-8 h-8 rounded-lg bg-royal_purple-soft text-royal_purple flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <p className="font-display font-extrabold text-[24px] text-text-primary mt-2">{card.value}</p>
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
            placeholder="Search reference, product, supplier, order…"
            className="w-full h-10 pl-9 pr-3 text-[14px] border border-border-subtle rounded-xl focus:outline-none focus:border-royal_purple"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by procurement status"
          className="h-10 px-3 rounded-xl border border-border-subtle text-[14px] bg-white"
        >
          <option value="all">All Statuses</option>
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-border-subtle shadow-card overflow-x-auto">
        <table className="w-full text-left text-[14px] min-w-[1020px]">
          <thead className="bg-background-lavender border-b border-border-subtle text-[11px] uppercase tracking-[0.08em] text-text-secondary">
            <tr>
              <th className="p-4">Reference</th>
              <th className="p-4">Product / Order</th>
              <th className="p-4">Supplier</th>
              <th className="p-4">Qty &amp; Cost</th>
              <th className="p-4">Logistics</th>
              <th className="p-4">Status</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {loading ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-text-secondary">Loading procurement records…</td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-10 text-center text-text-secondary">
                  {records.length === 0
                    ? 'No procurement records yet. They are created automatically when a paid order includes an item with availability set to Supplier Available and a linked supplier.'
                    : 'No procurement records match your filters.'}
                </td>
              </tr>
            ) : (
              filtered.map((r) => {
                const supplier = r.supplier_id ? suppliers[r.supplier_id] : null;
                const product = r.product_id ? products[r.product_id] : null;
                const order = r.order_id ? orders[r.order_id] : null;
                const totalCost = Number(r.supplier_cost || 0) + Number(r.direct_cost || 0);
                return (
                  <tr key={r.id} className="align-top hover:bg-background-lavender/60">
                    <td className="p-4">
                      <p className="font-semibold text-text-primary">{r.procurement_reference}</p>
                      <p className="text-[11.5px] text-text-secondary">{formatDate(r.created_at)}</p>
                    </td>
                    <td className="p-4">
                      <p className="font-medium text-text-primary">{product?.title || 'Product removed'}</p>
                      <p className="text-[12px] text-text-secondary">
                        {order ? `Order ${order.order_number}` : 'No linked order'}
                        {product?.sku ? ` · SKU ${product.sku}` : ''}
                      </p>
                    </td>
                    <td className="p-4">
                      <p className="font-medium text-text-primary">{supplier?.name || 'Unassigned'}</p>
                      {supplier?.phone && <p className="text-[12px] text-text-secondary">{supplier.phone}</p>}
                      {supplier?.email && <p className="text-[12px] text-text-secondary break-all">{supplier.email}</p>}
                    </td>
                    <td className="p-4 whitespace-nowrap">
                      <p className="font-semibold text-text-primary">× {r.quantity}</p>
                      <p className="text-[12px] text-text-secondary">
                        {formatCurrency(totalCost)}
                      </p>
                      <p className="text-[11px] text-text-secondary">
                        Cost {formatCurrency(Number(r.supplier_cost))} + {formatCurrency(Number(r.direct_cost))}
                      </p>
                    </td>
                    <td className="p-4 text-[12.5px] text-text-secondary">
                      {r.tracking_number ? <p className="text-text-primary">Tracking: {r.tracking_number}</p> : <p>No tracking yet</p>}
                      {r.expected_date && <p>Expected: {formatDate(r.expected_date)}</p>}
                      {r.received_at && <p>Received: {formatDateTime(r.received_at)}</p>}
                      {r.notes && <p className="mt-1 line-clamp-2">Note: {r.notes}</p>}
                    </td>
                    <td className="p-4">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full border text-[11px] font-semibold whitespace-nowrap ${
                          STATUS_STYLE[r.procurement_status] || STATUS_STYLE.pending
                        }`}
                      >
                        {STATUS_LABEL[r.procurement_status] || r.procurement_status}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="inline-flex flex-col items-end gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => openEdit(r)}>
                          <Edit3 className="w-3.5 h-3.5" /> Manage
                        </Button>
                        {r.procurement_status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => quickStatus(r, 'ordered')}
                            className="text-[11.5px] font-semibold text-royal_purple hover:underline cursor-pointer"
                          >
                            Mark Ordered
                          </button>
                        )}
                        {r.procurement_status !== 'received' && r.procurement_status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() =>
                              window.confirm('Mark this procurement as received?') && quickStatus(r, 'received')
                            }
                            className="text-[11.5px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                          >
                            Mark Received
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
        isOpen={Boolean(editing && form)}
        onClose={() => closeEdit(false)}
        title={editing ? `Procurement ${editing.procurement_reference}` : 'Procurement'}
        maxWidthClass="max-w-xl"
      >
        {editing && form && (
          <form onSubmit={saveEdit} className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="proc-status" className="block text-[13px] font-medium text-text-primary mb-1.5">
                  Procurement Status
                </label>
                <select
                  id="proc-status"
                  value={form.procurement_status}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      procurement_status: e.target.value as ProcurementStatus,
                      received_at:
                        e.target.value === 'received' && !form.received_at
                          ? new Date().toISOString()
                          : form.received_at,
                    })
                  }
                  className="w-full h-11 px-3 rounded-xl border border-border-subtle bg-white text-[14px]"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
              <Input
                label="Tracking Number"
                value={form.tracking_number}
                onChange={(e) => setForm({ ...form, tracking_number: e.target.value })}
              />
              <div>
                <label htmlFor="proc-expected" className="block text-[13px] font-medium text-text-primary mb-1.5">
                  Expected Date
                </label>
                <input
                  id="proc-expected"
                  type="date"
                  value={form.expected_date}
                  onChange={(e) => setForm({ ...form, expected_date: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl border border-border-subtle bg-white text-[14px]"
                />
              </div>
              <Input
                label="Supplier Cost (₦)"
                type="number"
                min="0"
                step="0.01"
                value={form.supplier_cost}
                onChange={(e) => setForm({ ...form, supplier_cost: e.target.value })}
              />
              <Input
                label="Direct Cost (₦)"
                type="number"
                min="0"
                step="0.01"
                value={form.direct_cost}
                onChange={(e) => setForm({ ...form, direct_cost: e.target.value })}
              />
            </div>
            <div>
              <label htmlFor="proc-notes" className="block text-[13px] font-medium text-text-primary mb-1.5">
                Procurement Notes
              </label>
              <textarea
                id="proc-notes"
                rows={3}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full p-3 rounded-xl border border-border-subtle text-[13.5px] focus:outline-none focus:border-royal_purple"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => closeEdit(true)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" isLoading={saving}>
                Save Changes
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
