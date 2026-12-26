'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Download, ExternalLink, ImageIcon, Pencil, Plus, RefreshCcw, Search, Star, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/context/ToastContext';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { formatCurrency, getEffectivePrice } from '@/lib/utils';
import { safeSourceUrl, sourceStoreLabel } from '@/lib/source-links';
import type { Product } from '@/types';

const AVAILABILITY_LABELS: Record<string, { label: string; className: string }> = {
  in_stock: { label: 'In Stock', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  supplier_available: {
    label: 'Supplier Available',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  out_of_stock: { label: 'Out of Stock', className: 'bg-red-50 text-red-700 border-red-200' },
};

export default function AdminProductsPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [page, setPage] = useState(1);
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [featuredBusyIds, setFeaturedBusyIds] = useState<string[]>([]);
  const [bulkFeaturing, setBulkFeaturing] = useState(false);
  const PAGE_SIZE = 20;

  const loadProducts = async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const [productsResult, costsResult] = await Promise.all([
      supabase
        .from('products')
        .select('*, category:categories(*), images:product_images(*)')
        .order('created_at', { ascending: false }),
      supabase.from('product_costs').select('product_id, cost_price'),
    ]);
    if (productsResult.error) {
      showToast('Could not load products.', 'error');
    }
    if (costsResult.error) {
      console.error('Could not load product costs:', costsResult.error);
    }
    const costByProduct = new Map<string, number>();
    for (const row of costsResult.data ?? []) {
      const cost = Number((row as { cost_price: unknown }).cost_price);
      if (Number.isFinite(cost)) {
        costByProduct.set(String((row as { product_id: unknown }).product_id), cost);
      }
    }
    setProducts(
      ((productsResult.data ?? []) as Product[]).map((p) => ({
        ...p,
        cost_price: costByProduct.has(p.id) ? costByProduct.get(p.id)! : null,
        images: [...(p.images ?? [])].sort((a, b) => a.sort_order - b.sort_order),
      }))
    );
    setLoading(false);
  };

  useEffect(() => {
    void loadProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const featuredCount = useMemo(
    () => products.filter((p) => p.is_featured && p.status === 'active').length,
    [products]
  );

  const filtered = useMemo(() => {
    let list = products;
    if (featuredOnly) {
      list = list.filter((p) => p.is_featured && p.status === 'active');
    }
    if (!search.trim()) return list;
    const q = search.toLowerCase();
    return list.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q)
    );
  }, [featuredOnly, products, search]);

  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

  const handleDelete = async (product: Product) => {
    const res = await fetch(`/api/admin/products/${product.id}`, { method: 'DELETE' });
    const data = (await res.json().catch(() => null)) as { error?: string } | null;
    if (!res.ok) {
      showToast(data?.error || 'Could not delete product.', 'error');
      return;
    }
    setProducts((prev) => prev.filter((p) => p.id !== product.id));
    setDeleteTarget(null);
    showToast(`Deleted "${product.title}"`, 'info');
  };

  const toggleFeatured = async (product: Product) => {
    if (featuredBusyIds.includes(product.id)) return;
    const next = !product.is_featured;
    setFeaturedBusyIds((prev) => [...prev, product.id]);
    try {
      const res = await fetch(`/api/admin/products/${product.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_featured: next }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !data?.ok) {
        showToast(data?.error || 'Could not update Featured status.', 'error');
        return;
      }
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, is_featured: next } : p))
      );
      showToast(
        next ? `"${product.title}" marked as Featured` : `"${product.title}" removed from Featured`,
        'success'
      );
    } catch {
      showToast('Could not update Featured status. Please try again.', 'error');
    } finally {
      setFeaturedBusyIds((prev) => prev.filter((id) => id !== product.id));
    }
  };

  const handleBulkFeatured = async (next: boolean) => {
    if (selectedIds.length === 0 || bulkFeaturing) return;
    const selected = products.filter((p) => selectedIds.includes(p.id));
    const skippedDrafts = next ? selected.filter((p) => p.status !== 'active') : [];
    const targets = next ? selected.filter((p) => p.status === 'active') : selected;
    if (targets.length === 0) {
      showToast('Publish draft products before marking them as Featured.', 'error');
      return;
    }
    setBulkFeaturing(true);
    try {
      const outcomes = await Promise.allSettled(
        targets.map(async (product) => {
          const res = await fetch(`/api/admin/products/${product.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ is_featured: next }),
          });
          const data = (await res.json().catch(() => null)) as
            | { ok?: boolean; error?: string }
            | null;
          if (!res.ok || !data?.ok) {
            throw new Error(data?.error || 'Could not update Featured status.');
          }
          return product.id;
        })
      );
      const succeededIds = outcomes.flatMap((outcome) =>
        outcome.status === 'fulfilled' ? [outcome.value] : []
      );
      const failed = outcomes.length - succeededIds.length;
      if (succeededIds.length > 0) {
        setProducts((prev) =>
          prev.map((p) => (succeededIds.includes(p.id) ? { ...p, is_featured: next } : p))
        );
      }
      if (failed > 0) {
        const firstError = outcomes.find(
          (outcome): outcome is PromiseRejectedResult => outcome.status === 'rejected'
        )?.reason;
        showToast(
          succeededIds.length > 0
            ? `${succeededIds.length} updated, ${failed} failed. ${firstError instanceof Error ? firstError.message : ''}`.trim()
            : firstError instanceof Error
              ? firstError.message
              : 'Could not update Featured status.',
          failed === outcomes.length ? 'error' : 'info'
        );
      } else {
        const draftNote =
          skippedDrafts.length > 0
            ? ` ${skippedDrafts.length} draft${skippedDrafts.length === 1 ? '' : 's'} skipped - publish first.`
            : '';
        showToast(
          `${succeededIds.length} product${succeededIds.length === 1 ? '' : 's'} ${
            next ? 'marked as Featured' : 'removed from Featured'
          }.${draftNote}`,
          skippedDrafts.length > 0 ? 'info' : 'success'
        );
      }
      setSelectedIds([]);
    } finally {
      setBulkFeaturing(false);
    }
  };

  const handleBulkStatus = async (status: 'active' | 'draft') => {
    if (selectedIds.length === 0) return;
    const outcomes = await Promise.allSettled(
      selectedIds.map(async (id) => {
        const res = await fetch(`/api/admin/products/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        });
        const data = (await res.json().catch(() => null)) as
          | { ok?: boolean; error?: string; is_featured?: boolean }
          | null;
        if (!res.ok || !data?.ok) {
          throw new Error(data?.error || `status ${res.status}`);
        }
        return { id, is_featured: status === 'draft' ? false : Boolean(data.is_featured) };
      })
    );
    const succeeded = outcomes.flatMap((outcome) =>
      outcome.status === 'fulfilled' ? [outcome.value] : []
    );
    const failed = outcomes.length - succeeded.length;
    if (succeeded.length > 0) {
      const byId = new Map(succeeded.map((item) => [item.id, item.is_featured]));
      setProducts((prev) =>
        prev.map((p) =>
          byId.has(p.id) ? { ...p, status, is_featured: byId.get(p.id) ?? false } : p
        )
      );
    }
    if (failed > 0) {
      showToast(
        failed === selectedIds.length
          ? 'Could not update products. Please try again.'
          : `${succeeded.length} updated, ${failed} failed.`,
        failed === selectedIds.length ? 'error' : 'info'
      );
      if (succeeded.length === 0) return;
    } else {
      showToast(
        `Updated ${succeeded.length} product${succeeded.length === 1 ? '' : 's'} to ${status}`,
        'success'
      );
    }
    setSelectedIds([]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-[30px] sm:text-[34px] tracking-tight text-text-primary">
            Products
          </h1>
          <p className="text-[14px] text-text-secondary mt-1">
            {filtered.length} product{filtered.length === 1 ? '' : 's'} in catalogue
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a href="/api/admin/products/export?format=xlsx" download>
            <Button variant="outline">
              <Download className="w-4 h-4" />
              Export Excel
            </Button>
          </a>
          <a href="/api/admin/products/export?format=csv" download>
            <Button variant="outline">
              <Download className="w-4 h-4" />
              Export CSV
            </Button>
          </a>
          <Link href="/admin/products/new">
            <Button variant="primary">
              <Plus className="w-4 h-4" />
              Add Product
            </Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-border-subtle shadow-card">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setSelectedIds([]);
              setPage(1);
            }}
            placeholder="Search by name, brand or SKU…"
            className="w-full h-10 pl-9 pr-3 text-[14px] border border-border-subtle rounded-xl focus:outline-none focus:border-royal_purple"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setFeaturedOnly((prev) => !prev);
            setSelectedIds([]);
            setPage(1);
          }}
          aria-pressed={featuredOnly}
          className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-[13px] font-semibold transition-colors cursor-pointer ${
            featuredOnly
              ? 'border-champagne_gold bg-champagne_gold/20 text-text-primary'
              : 'border-border-subtle bg-white text-text-secondary hover:border-champagne_gold hover:text-text-primary'
          }`}
        >
          <Star
            className={`w-4 h-4 ${featuredOnly ? 'fill-champagne_gold text-champagne_gold' : ''}`}
          />
          Featured only ({featuredCount})
        </button>

        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] text-text-secondary mr-1">
              {selectedIds.length} selected
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleBulkFeatured(true)}
              disabled={bulkFeaturing}
            >
              <Star className="w-3.5 h-3.5" />
              Mark Featured
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleBulkFeatured(false)}
              disabled={bulkFeaturing}
            >
              Remove Featured
            </Button>
            <Button size="sm" variant="outline" onClick={() => handleBulkStatus('active')}>
              Publish
            </Button>
            <Button size="sm" variant="outline" onClick={() => handleBulkStatus('draft')}>
              Move to Draft
            </Button>
          </div>
        )}
      </div>

      <p className="flex items-start gap-2 rounded-xl border border-border-subtle bg-background-lavender/60 px-4 py-3 text-[12.5px] leading-relaxed text-text-secondary">
        <RefreshCcw className="mt-0.5 h-3.5 w-3.5 shrink-0 text-royal_purple" />
        <span>
          Featured items auto-rotate every 24 hours. Each day, a featured product is swapped for
          another published product from the same category when one is available; featured items
          that are the only published product in their category stay Featured.
        </span>
      </p>

      <div className="bg-white rounded-2xl border border-border-subtle shadow-card overflow-x-auto">
        <table className="w-full text-left text-[14px] min-w-[1080px]">
          <thead className="bg-background-lavender border-b border-border-subtle text-[11px] uppercase tracking-[0.08em] text-text-secondary">
            <tr>
              <th className="p-4 w-10">
                <input
                  type="checkbox"
                  checked={paginated.length > 0 && selectedIds.length === paginated.length}
                  onChange={(e) => setSelectedIds(e.target.checked ? paginated.map((p) => p.id) : [])}
                  className="accent-[#5B2E91] cursor-pointer"
                  aria-label="Select all on page"
                />
              </th>
              <th className="p-4">Product</th>
              <th className="p-4">Category</th>
              <th className="p-4">Price</th>
              <th className="p-4">Cost / Profit</th>
              <th className="p-4">Availability</th>
              <th className="p-4">Stock</th>
              <th className="p-4">Status</th>
              <th className="p-4">Featured</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {loading ? (
              <tr>
                <td colSpan={10} className="p-8 text-center text-text-secondary">
                  Loading products…
                </td>
              </tr>
            ) : paginated.length === 0 ? (
              <tr>
                <td colSpan={10} className="p-10 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-soft_lavender_grey flex items-center justify-center mx-auto mb-3">
                    <ImageIcon className="w-6 h-6 text-royal_purple" />
                  </div>
                  <p className="text-[15px] font-semibold text-text-primary mb-1">
                    {products.length === 0
                      ? 'No products yet'
                      : featuredOnly && !search.trim()
                        ? 'No featured products yet'
                        : 'No products match your search'}
                  </p>
                  <p className="text-[13px] text-text-secondary mb-4">
                    {products.length === 0
                      ? 'Add products with verified prices, images and availability to start selling.'
                      : featuredOnly && !search.trim()
                        ? 'Click "Not featured" on any published product to add it to the homepage Featured shelf.'
                        : 'Try a different search term.'}
                  </p>
                  {products.length === 0 && (
                    <Link href="/admin/products/new">
                      <Button variant="primary" size="sm">
                        <Plus className="w-4 h-4" /> Add your first product
                      </Button>
                    </Link>
                  )}
                </td>
              </tr>
            ) : (
              paginated.map((product) => {
                const img = product.images?.[0]?.image_url;
                const effectivePrice = getEffectivePrice(product);
                const costPrice =
                  product.cost_price === null || product.cost_price === undefined
                    ? null
                    : Number(product.cost_price);
                const unitProfit = costPrice !== null ? effectivePrice - costPrice : null;
                const availability =
                  AVAILABILITY_LABELS[product.availability_status] || AVAILABILITY_LABELS.in_stock;
                return (
                  <tr key={product.id} className="hover:bg-background-lavender/60">
                    <td className="p-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(product.id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked
                              ? [...prev, product.id]
                              : prev.filter((id) => id !== product.id)
                          )
                        }
                        className="accent-[#5B2E91] cursor-pointer"
                        aria-label={`Select ${product.title}`}
                      />
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="relative w-11 h-11 rounded-xl overflow-hidden bg-soft_lavender_grey shrink-0 flex items-center justify-center">
                          {img ? (
                            <Image src={img} alt={product.title} fill sizes="44px" className="object-cover" />
                          ) : (
                            <ImageIcon className="w-4 h-4 text-text-secondary/50" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <span className="block font-semibold text-text-primary line-clamp-1">
                            {product.title}
                          </span>
                          <span className="text-[12px] text-text-secondary">
                            {[product.brand, product.sku].filter(Boolean).join(' · ') || 'No brand/SKU'}
                          </span>
                          {safeSourceUrl(product.source_url) && (
                            <a
                              href={safeSourceUrl(product.source_url)!}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={safeSourceUrl(product.source_url)!}
                              className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-royal_purple hover:underline"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" />
                              Source: {sourceStoreLabel(product.source_url)}
                            </a>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-text-secondary">{product.category?.name || '—'}</td>
                    <td className="p-4">
                      <span className="font-semibold text-text-primary">
                        {formatCurrency(effectivePrice)}
                      </span>
                      {product.sale_price && product.sale_price < product.price && (
                        <span className="block text-[11px] text-text-secondary line-through">
                          {formatCurrency(product.price)}
                        </span>
                      )}
                    </td>
                    <td className="p-4">
                      {costPrice === null ? (
                        <span className="inline-flex px-2.5 py-1 rounded-full border border-amber-200 bg-amber-50 text-amber-800 text-[11px] font-semibold whitespace-nowrap">
                          Not set
                        </span>
                      ) : (
                        <>
                          <span className="font-semibold text-text-primary">
                            {formatCurrency(costPrice)}
                          </span>
                          {unitProfit !== null && (
                            <span
                              className={`block text-[11px] font-medium whitespace-nowrap ${
                                unitProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                              }`}
                            >
                              {formatCurrency(unitProfit)} profit/unit
                            </span>
                          )}
                        </>
                      )}
                    </td>
                    <td className="p-4">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full border text-[11px] font-semibold whitespace-nowrap ${availability.className}`}
                      >
                        {availability.label}
                      </span>
                    </td>
                    <td className="p-4 text-text-secondary">
                      {product.track_inventory ? product.stock_quantity : 'Not tracked'}
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold capitalize ${
                          product.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {product.status}
                      </span>
                    </td>
                    <td className="p-4">
                      <button
                        type="button"
                        onClick={() => void toggleFeatured(product)}
                        disabled={featuredBusyIds.includes(product.id)}
                        aria-pressed={product.is_featured}
                        aria-label={`${
                          product.is_featured ? 'Remove' : 'Mark'
                        } ${product.title} ${product.is_featured ? 'from' : 'as'} Featured`}
                        title={
                          product.is_featured
                            ? 'Click to remove from Featured'
                            : product.status === 'active'
                              ? 'Click to mark as Featured'
                              : 'Publish this product first, then mark it as Featured'
                        }
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait ${
                          product.is_featured
                            ? 'border-champagne_gold bg-champagne_gold/25 text-text-primary hover:bg-champagne_gold/40'
                            : 'border-border-subtle bg-white text-text-secondary hover:border-champagne_gold hover:text-text-primary'
                        }`}
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            product.is_featured ? 'fill-champagne_gold text-champagne_gold' : ''
                          }`}
                        />
                        {product.is_featured ? 'Featured' : 'Not featured'}
                      </button>
                    </td>
                    <td className="p-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Link
                          href={`/products/${product.slug}`}
                          target="_blank"
                          className="p-2 text-text-secondary hover:text-royal_purple rounded-lg"
                          title="View on storefront"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </Link>
                        <Link
                          href={`/admin/products/${product.id}`}
                          className="p-2 text-text-secondary hover:text-royal_purple rounded-lg"
                          title="Edit product"
                        >
                          <Pencil className="w-4 h-4" />
                        </Link>
                        <button
                          onClick={() => setDeleteTarget(product)}
                          className="p-2 text-text-secondary hover:text-destructive rounded-lg cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-[13px] text-text-secondary">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      )}

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Confirm Deletion"
      >
        <p className="text-[15px] text-text-secondary mb-6">
          Are you sure you want to permanently delete{' '}
          <strong className="text-text-primary">{deleteTarget?.title}</strong>? This also removes its
          images. Orders that already include this product keep their historical records.
        </p>
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => deleteTarget && handleDelete(deleteTarget)}
          >
            Delete Product
          </Button>
        </div>
      </Modal>
    </div>
  );
}
