'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Download, ExternalLink, Package, Save, Search, Warehouse } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { AutoSaveStatus } from '@/components/admin/AutoSaveStatus';
import { useAutoSave } from '@/hooks/useAutoSave';
import { useToast } from '@/context/ToastContext';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { readDraft } from '@/lib/admin-drafts';
import { formatCurrency, getEffectivePrice } from '@/lib/utils';
import { safeSourceUrl, sourceStoreLabel } from '@/lib/source-links';
import type { AvailabilityStatus, Product } from '@/types';

const INVENTORY_DRAFT_KEY = 'bg_draft_v1_inventory_edits';

async function postInventoryRows(rows: InventoryUpdate[]): Promise<void> {
  const res = await fetch('/api/admin/inventory', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rows }),
    keepalive: true,
  });
  const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
  if (!res.ok || !data?.ok) {
    throw new Error(data?.error || 'Could not update inventory.');
  }
}

type InventoryRow = Pick<
  Product,
  | 'id'
  | 'title'
  | 'slug'
  | 'sku'
  | 'brand'
  | 'price'
  | 'sale_price'
  | 'sale_start'
  | 'sale_end'
  | 'stock_quantity'
  | 'track_inventory'
  | 'allow_backorders'
  | 'availability_status'
  | 'status'
  | 'updated_at'
  | 'source_url'
  | 'category'
> & { category?: { name: string } | null };

const AVAILABILITY_OPTIONS: Array<{ value: AvailabilityStatus; label: string }> = [
  { value: 'in_stock', label: 'In Stock' },
  { value: 'supplier_available', label: 'Available from Supplier' },
  { value: 'out_of_stock', label: 'Out of Stock' },
];

const AVAILABILITY_STYLE: Record<string, string> = {
  in_stock: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  supplier_available: 'bg-amber-50 text-amber-800 border-amber-200',
  out_of_stock: 'bg-red-50 text-red-700 border-red-200',
};

interface Draft {
  stock: string;
  availability: AvailabilityStatus;
}

interface InventoryUpdate {
  id: string;
  stock_quantity: number;
  availability_status: AvailabilityStatus;
}

const AVAILABILITY_VALUES: AvailabilityStatus[] = ['in_stock', 'supplier_available', 'out_of_stock'];

function parseDraft(draft: Draft): { stock_quantity: number; availability_status: AvailabilityStatus } {
  return {
    stock_quantity: Math.max(0, Math.floor(Number(draft.stock) || 0)),
    availability_status: draft.availability,
  };
}

function csvCell(value: unknown): string {
  const s = String(value ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function AdminInventoryPage() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<InventoryRow[]>([]);
  const [search, setSearch] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('all');
  const [edits, setEdits] = useState<Record<string, Draft>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    const { data, error } = await supabase
      .from('products')
      .select(
        'id, title, slug, sku, brand, price, sale_price, sale_start, sale_end, stock_quantity, track_inventory, allow_backorders, availability_status, status, updated_at, source_url, category:categories(name)'
      )
      .order('title', { ascending: true });
    if (error) showToast('Could not load inventory.', 'error');
    const list = (data ?? []) as unknown as InventoryRow[];
    setRows(list);
    // Restore unsaved row edits from before a refresh. They auto-save as soon
    // as the page has loaded (useAutoSave treats a stored draft as pending).
    const stored = readDraft<Record<string, Draft>>(INVENTORY_DRAFT_KEY);
    const validIds = new Set(list.map((r) => r.id));
    const restored: Record<string, Draft> = {};
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
      for (const [id, value] of Object.entries(stored)) {
        if (!validIds.has(id) || !value || typeof value !== 'object') continue;
        const stock = typeof value.stock === 'string' ? value.stock : String(value.stock ?? '');
        const availability = AVAILABILITY_VALUES.includes(value.availability)
          ? value.availability
          : null;
        if (!availability) continue;
        restored[id] = { stock, availability };
      }
    }
    setEdits(restored);
    setLoading(false);
  }, [showToast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    const lowStock = rows.filter(
      (r) => r.track_inventory && r.stock_quantity > 0 && r.stock_quantity <= 5
    ).length;
    const stockValue = rows.reduce(
      (sum, r) => sum + (r.track_inventory ? r.stock_quantity * Number(getEffectivePrice(r)) : 0),
      0
    );
    return {
      total: rows.length,
      inStock: rows.filter((r) => r.availability_status === 'in_stock').length,
      supplier: rows.filter((r) => r.availability_status === 'supplier_available').length,
      out: rows.filter((r) => r.availability_status === 'out_of_stock').length,
      lowStock,
      stockValue,
    };
  }, [rows]);

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (availabilityFilter === 'low_stock') {
        if (!(r.track_inventory && r.stock_quantity > 0 && r.stock_quantity <= 5)) return false;
      } else if (availabilityFilter !== 'all' && r.availability_status !== availabilityFilter) {
        return false;
      }
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return [r.title, r.sku, r.brand, r.category?.name].filter(Boolean).join(' ').toLowerCase().includes(q);
    });
  }, [rows, search, availabilityFilter]);

  const getDraft = (row: InventoryRow): Draft =>
    edits[row.id] || { stock: String(row.stock_quantity ?? 0), availability: row.availability_status };

  const isDirty = (row: InventoryRow): boolean => {
    const draft = edits[row.id];
    if (!draft) return false;
    return draft.stock !== String(row.stock_quantity ?? 0) || draft.availability !== row.availability_status;
  };

  // Debounced backend autosave for every edited row + immediate localStorage
  // draft backup. Restored drafts are flushed to the server automatically.
  const auto = useAutoSave<Record<string, Draft>>({
    storageKey: INVENTORY_DRAFT_KEY,
    value: edits,
    enabled: !loading,
    save: async (value) => {
      const updates: InventoryUpdate[] = [];
      for (const [id, draft] of Object.entries(value)) {
        if (!draft || typeof draft.stock !== 'string') continue;
        if (!AVAILABILITY_VALUES.includes(draft.availability)) continue;
        updates.push({ id, ...parseDraft(draft) });
      }
      if (updates.length === 0) return;
      await postInventoryRows(updates);
      const byId = new Map(updates.map((u) => [u.id, u]));
      setRows((prev) =>
        prev.map((r) => {
          const u = byId.get(r.id);
          return u
            ? {
                ...r,
                stock_quantity: u.stock_quantity,
                availability_status: u.availability_status,
              }
            : r;
        })
      );
    },
  });

  const saveRow = async (row: InventoryRow) => {
    const draft = getDraft(row);
    const parsed = parseDraft(draft);
    if (!isSupabaseConfigured()) return;
    setSavingId(row.id);
    try {
      auto.cancelPending();
      await auto.waitForIdle();
      await postInventoryRows([{ id: row.id, ...parsed }]);
      setRows((prev) =>
        prev.map((r) =>
          r.id === row.id
            ? {
                ...r,
                stock_quantity: parsed.stock_quantity,
                availability_status: parsed.availability_status,
              }
            : r
        )
      );
      setEdits((prev) => {
        const next = { ...prev };
        delete next[row.id];
        return next;
      });
      showToast(`Updated ${row.title}`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update inventory.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  const exportCsv = () => {
    const header = [
      'Product',
      'SKU',
      'Brand',
      'Category',
      'Status',
      'Retail Price',
      'Effective Price',
      'Track Inventory',
      'Stock Quantity',
      'Availability',
      'Allow Backorders',
      'Source Link',
    ].join(',');
    const body = filtered.map((r) =>
      [
        r.title,
        r.sku || '',
        r.brand || '',
        r.category?.name || '',
        r.status,
        r.price,
        getEffectivePrice(r),
        r.track_inventory ? 'yes' : 'no',
        r.track_inventory ? r.stock_quantity : '',
        r.availability_status,
        r.allow_backorders ? 'yes' : 'no',
        safeSourceUrl(r.source_url) || '',
      ]
        .map(csvCell)
        .join(',')
    );
    const blob = new Blob([`${header}\n${body.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `blazing-gadgets-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const cards = [
    { label: 'Products', value: String(stats.total), sub: 'All catalogue items', icon: Package },
    { label: 'In Stock', value: String(stats.inStock), sub: 'Ready to fulfil', icon: Warehouse },
    { label: 'Supplier Available', value: String(stats.supplier), sub: 'Sourced on order', icon: Warehouse },
    { label: 'Out of Stock', value: String(stats.out), sub: `${stats.lowStock} low stock (≤5)`, icon: AlertTriangle },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-[30px] sm:text-[34px] tracking-tight text-text-primary">
            Inventory
          </h1>
          <p className="text-[14px] text-text-secondary mt-1">
            Monitor stock levels and availability across the catalogue. Stock value at selling price:{' '}
            <span className="font-semibold text-text-primary">{formatCurrency(stats.stockValue)}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <AutoSaveStatus
            status={auto.status}
            error={auto.error}
            onRetry={() => void auto.saveNow()}
          />
          <Button variant="outline" onClick={exportCsv} disabled={filtered.length === 0}>
            <Download className="w-4 h-4" /> Export CSV ({filtered.length})
          </Button>
        </div>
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
            placeholder="Search product, SKU, brand…"
            className="w-full h-10 pl-9 pr-3 text-[14px] border border-border-subtle rounded-xl focus:outline-none focus:border-royal_purple"
          />
        </div>
        <select
          value={availabilityFilter}
          onChange={(e) => setAvailabilityFilter(e.target.value)}
          aria-label="Filter by availability"
          className="h-10 px-3 rounded-xl border border-border-subtle text-[14px] bg-white"
        >
          <option value="all">All Availability</option>
          <option value="in_stock">In Stock</option>
          <option value="supplier_available">Supplier Available</option>
          <option value="out_of_stock">Out of Stock</option>
          <option value="low_stock">Low Stock (≤5)</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-border-subtle shadow-card overflow-x-auto">
        <table className="w-full text-left text-[14px] min-w-[900px]">
          <thead className="bg-background-lavender border-b border-border-subtle text-[11px] uppercase tracking-[0.08em] text-text-secondary">
            <tr>
              <th className="p-4">Product</th>
              <th className="p-4">Category / Status</th>
              <th className="p-4">Price</th>
              <th className="p-4">Stock Quantity</th>
              <th className="p-4">Availability</th>
              <th className="p-4 text-right">Save</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {loading ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-text-secondary">Loading inventory…</td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-10 text-center text-text-secondary">
                  {rows.length === 0 ? (
                    <>
                      No products yet.{' '}
                      <Link href="/admin/products/new" className="text-royal_purple font-semibold hover:underline">
                        Add your first product
                      </Link>
                      .
                    </>
                  ) : (
                    'No products match your filters.'
                  )}
                </td>
              </tr>
            ) : (
              filtered.map((row) => {
                const draft = getDraft(row);
                const lowStock = row.track_inventory && row.stock_quantity > 0 && row.stock_quantity <= 5;
                return (
                  <tr key={row.id} className="hover:bg-background-lavender/60">
                    <td className="p-4">
                      <p className="font-semibold text-text-primary">{row.title}</p>
                      <p className="text-[12px] text-text-secondary">
                        {[row.brand, row.sku].filter(Boolean).join(' · ') || 'No brand/SKU'}
                      </p>
                      {safeSourceUrl(row.source_url) && (
                        <a
                          href={safeSourceUrl(row.source_url)!}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={safeSourceUrl(row.source_url)!}
                          className="mt-1 inline-flex max-w-full items-center gap-1 text-[11.5px] font-medium text-royal_purple hover:underline"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span className="truncate">
                            Source: {sourceStoreLabel(row.source_url)}
                          </span>
                        </a>
                      )}
                    </td>
                    <td className="p-4">
                      <p className="text-text-secondary">{row.category?.name || 'Uncategorised'}</p>
                      <span
                        className={`inline-flex mt-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          row.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="p-4 font-semibold whitespace-nowrap">
                      {formatCurrency(getEffectivePrice(row))}
                    </td>
                    <td className="p-4">
                      {row.track_inventory ? (
                        <div>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={draft.stock}
                            onChange={(e) =>
                              setEdits((prev) => ({
                                ...prev,
                                [row.id]: { ...draft, stock: e.target.value },
                              }))
                            }
                            aria-label={`Stock quantity for ${row.title}`}
                            className="w-24 h-9 px-2.5 rounded-lg border border-border-subtle text-[13px] focus:outline-none focus:border-royal_purple"
                          />
                          {lowStock && (
                            <p className="text-[11px] font-semibold text-amber-700 mt-1">Low stock</p>
                          )}
                        </div>
                      ) : (
                        <span className="text-text-secondary">Not tracked</span>
                      )}
                    </td>
                    <td className="p-4">
                      <select
                        value={draft.availability}
                        onChange={(e) =>
                          setEdits((prev) => ({
                            ...prev,
                            [row.id]: { ...draft, availability: e.target.value as AvailabilityStatus },
                          }))
                        }
                        aria-label={`Availability for ${row.title}`}
                        className={`h-9 px-2.5 rounded-lg border text-[12.5px] font-semibold bg-white ${
                          AVAILABILITY_STYLE[draft.availability] || ''
                        }`}
                      >
                        {AVAILABILITY_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                    </td>
                    <td className="p-4 text-right">
                      <Button
                        size="sm"
                        variant={isDirty(row) ? 'primary' : 'outline'}
                        disabled={!isDirty(row) || savingId !== null}
                        isLoading={savingId === row.id}
                        onClick={() => saveRow(row)}
                      >
                        <Save className="w-3.5 h-3.5" /> Save
                      </Button>
                    </td>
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
