'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Edit3,
  Link2,
  Mail,
  MapPin,
  Phone,
  Plus,
  Search,
  Trash2,
  Truck,
  MessageCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/context/ToastContext';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { clearSession, readSession, writeSession } from '@/lib/admin-drafts';
import { useLocalFormDraft } from '@/hooks/useLocalFormDraft';
import { formatCurrency, getEffectivePrice } from '@/lib/utils';
import type { AvailabilityStatus, Product, Supplier, SupplierProduct } from '@/types';

const EMPTY_SUPPLIER = {
  name: '',
  contact_person: '',
  phone: '',
  email: '',
  whatsapp: '',
  location: '',
  product_categories: '',
  supplier_reference: '',
  payment_terms: '',
  delivery_arrangements: '',
  notes: '',
  is_active: true,
};

const EMPTY_LINK = {
  product_id: '',
  supplier_sku: '',
  supplier_cost: '',
  direct_cost: '',
  supplier_availability: 'supplier_available' as AvailabilityStatus,
  supplier_stock_note: '',
  procurement_notes: '',
  is_preferred: false,
};

type SupplierForm = typeof EMPTY_SUPPLIER;
type LinkForm = typeof EMPTY_LINK;

const supplierDraftKey = (id: string | null) => `bg_draft_v1_admin_supplier_${id ?? 'new'}`;
const linkDraftKey = (linkId: string | null, supplierId: string | null) =>
  linkId
    ? `bg_draft_v1_admin_supplier_link_${linkId}`
    : `bg_draft_v1_admin_supplier_link_new_${supplierId ?? 'none'}`;

// Which modal was open, so a refresh reopens it and shows the restored draft.
const SUPPLIER_OPEN_KEY = 'bg_session_admin_supplier_open';
const SOURCING_OPEN_KEY = 'bg_session_admin_sourcing_open';
const LINK_OPEN_KEY = 'bg_session_admin_supplier_link_open';

export default function AdminSuppliersPage() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [links, setLinks] = useState<SupplierProduct[]>([]);
  const [products, setProducts] = useState<Array<Pick<Product, 'id' | 'title' | 'price' | 'sale_price' | 'sale_start' | 'sale_end'>>>([]);
  const [search, setSearch] = useState('');

  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [editingSupplierId, setEditingSupplierId] = useState<string | null>(null);
  const [supplierForm, setSupplierForm] = useState<SupplierForm>(EMPTY_SUPPLIER);
  const [savingSupplier, setSavingSupplier] = useState(false);

  const [sourcingSupplierId, setSourcingSupplierId] = useState<string | null>(null);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [editingLinkId, setEditingLinkId] = useState<string | null>(null);
  const [linkForm, setLinkForm] = useState<LinkForm>(EMPTY_LINK);
  const [savingLink, setSavingLink] = useState(false);

  // Keep partially typed supplier and sourcing-link forms across refreshes
  // (keyed per record so editing different suppliers never mixes drafts).
  const supplierDraft = useLocalFormDraft<SupplierForm>({
    storageKey: supplierDraftKey(editingSupplierId),
    value: supplierForm,
    enabled: supplierModalOpen,
    isBlank: (value) => JSON.stringify(value) === JSON.stringify(EMPTY_SUPPLIER),
    onRestore: (draft) => setSupplierForm({ ...EMPTY_SUPPLIER, ...draft }),
  });

  const defaultLinkForm = useMemo<LinkForm>(
    () => ({ ...EMPTY_LINK, product_id: products[0]?.id || '' }),
    [products]
  );
  const linkDraft = useLocalFormDraft<LinkForm>({
    storageKey: linkDraftKey(editingLinkId, sourcingSupplierId),
    value: linkForm,
    enabled: linkModalOpen,
    isBlank: (value) => JSON.stringify(value) === JSON.stringify(defaultLinkForm),
    onRestore: (draft) => setLinkForm({ ...EMPTY_LINK, ...draft }),
  });

  const closeSupplierModal = (discardDraft = false) => {
    if (discardDraft) supplierDraft.clearStoredDraft();
    clearSession(SUPPLIER_OPEN_KEY);
    setSupplierModalOpen(false);
  };

  const closeLinkForm = (discardDraft = false) => {
    if (discardDraft) linkDraft.clearStoredDraft();
    clearSession(LINK_OPEN_KEY);
    setLinkModalOpen(false);
  };

  const openSourcing = (supplierId: string) => {
    writeSession(SOURCING_OPEN_KEY, { supplierId });
    setSourcingSupplierId(supplierId);
  };

  const closeSourcingModal = () => {
    clearSession(SOURCING_OPEN_KEY);
    setSourcingSupplierId(null);
    closeLinkForm(false);
  };

  const loadAll = async () => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    const supabase = createClient();
    const [supRes, linkRes, prodRes] = await Promise.all([
      supabase.from('suppliers').select('*').order('name', { ascending: true }),
      supabase.from('supplier_products').select('*').order('created_at', { ascending: false }),
      supabase
        .from('products')
        .select('id, title, price, sale_price, sale_start, sale_end')
        .order('title', { ascending: true }),
    ]);
    if (supRes.error || linkRes.error || prodRes.error) {
      showToast('Some supplier data could not be loaded.', 'error');
    }
    setSuppliers((supRes.data ?? []) as Supplier[]);
    setLinks((linkRes.data ?? []) as SupplierProduct[]);
    setProducts((prodRes.data ?? []) as Array<Pick<Product, 'id' | 'title' | 'price' | 'sale_price' | 'sale_start' | 'sale_end'>>);
    setLoading(false);
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const supplierMap = useMemo(() => new Map(suppliers.map((s) => [s.id, s])), [suppliers]);

  const filteredSuppliers = useMemo(() => {
    if (!search.trim()) return suppliers;
    const q = search.toLowerCase();
    return suppliers.filter((s) =>
      [s.name, s.contact_person, s.location, s.phone, s.email, ...(s.product_categories ?? [])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [suppliers, search]);

  const openNewSupplier = () => {
    writeSession(SUPPLIER_OPEN_KEY, { editingId: null });
    setEditingSupplierId(null);
    setSupplierForm(EMPTY_SUPPLIER);
    setSupplierModalOpen(true);
  };

  const openEditSupplier = (s: Supplier) => {
    writeSession(SUPPLIER_OPEN_KEY, { editingId: s.id });
    setEditingSupplierId(s.id);
    setSupplierForm({
      name: s.name,
      contact_person: s.contact_person || '',
      phone: s.phone || '',
      email: s.email || '',
      whatsapp: s.whatsapp || '',
      location: s.location || '',
      product_categories: (s.product_categories ?? []).join(', '),
      supplier_reference: s.supplier_reference || '',
      payment_terms: s.payment_terms || '',
      delivery_arrangements: s.delivery_arrangements || '',
      notes: s.notes || '',
      is_active: s.is_active !== false,
    });
    setSupplierModalOpen(true);
  };

  const saveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierForm.name.trim()) {
      showToast('Supplier name is required.', 'error');
      return;
    }
    if (!isSupabaseConfigured()) return;
    setSavingSupplier(true);
    try {
      const supabase = createClient();
      const payload = {
        name: supplierForm.name.trim(),
        contact_person: supplierForm.contact_person.trim() || null,
        phone: supplierForm.phone.trim() || null,
        email: supplierForm.email.trim() || null,
        whatsapp: supplierForm.whatsapp.trim() || null,
        location: supplierForm.location.trim() || null,
        product_categories: supplierForm.product_categories
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean),
        supplier_reference: supplierForm.supplier_reference.trim() || null,
        payment_terms: supplierForm.payment_terms.trim() || null,
        delivery_arrangements: supplierForm.delivery_arrangements.trim() || null,
        notes: supplierForm.notes.trim() || null,
        is_active: supplierForm.is_active,
        updated_at: new Date().toISOString(),
      };
      if (editingSupplierId) {
        const { error } = await supabase.from('suppliers').update(payload).eq('id', editingSupplierId);
        if (error) throw error;
        showToast('Supplier updated', 'success');
      } else {
        const { error } = await supabase.from('suppliers').insert(payload);
        if (error) throw error;
        showToast('Supplier added', 'success');
      }
      supplierDraft.clearStoredDraft();
      clearSession(SUPPLIER_OPEN_KEY);
      setSupplierModalOpen(false);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save supplier', 'error');
    } finally {
      setSavingSupplier(false);
    }
  };

  const deleteSupplier = async (supplier: Supplier) => {
    if (
      !window.confirm(
        `Delete supplier "${supplier.name}"? Its product sourcing links will also be removed.`
      )
    ) {
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.from('suppliers').delete().eq('id', supplier.id);
    if (error) {
      showToast(error.message || 'Could not delete supplier.', 'error');
      return;
    }
    showToast('Supplier deleted', 'info');
    await loadAll();
  };

  // ---- Sourcing links ----
  const openNewLink = (supplierId: string) => {
    writeSession(SOURCING_OPEN_KEY, { supplierId });
    writeSession(LINK_OPEN_KEY, { editingLinkId: null, supplierId });
    setSourcingSupplierId(supplierId);
    setEditingLinkId(null);
    setLinkForm({ ...EMPTY_LINK, product_id: products[0]?.id || '' });
    setLinkModalOpen(true);
  };

  const openEditLink = (link: SupplierProduct) => {
    writeSession(SOURCING_OPEN_KEY, { supplierId: link.supplier_id });
    writeSession(LINK_OPEN_KEY, { editingLinkId: link.id, supplierId: link.supplier_id });
    setSourcingSupplierId(link.supplier_id);
    setEditingLinkId(link.id);
    setLinkForm({
      product_id: link.product_id,
      supplier_sku: link.supplier_sku || '',
      supplier_cost: String(link.supplier_cost ?? 0),
      direct_cost: String(link.direct_cost ?? 0),
      supplier_availability: (link.supplier_availability as AvailabilityStatus) || 'supplier_available',
      supplier_stock_note: link.supplier_stock_note || '',
      procurement_notes: link.procurement_notes || '',
      is_preferred: Boolean(link.is_preferred),
    });
    setLinkModalOpen(true);
  };

  const saveLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourcingSupplierId) return;
    if (!linkForm.product_id) {
      showToast('Choose a product to link.', 'error');
      return;
    }
    const supplierCost = Number(linkForm.supplier_cost);
    const directCost = Number(linkForm.direct_cost) || 0;
    if (!Number.isFinite(supplierCost) || supplierCost < 0) {
      showToast('Enter a valid supplier cost.', 'error');
      return;
    }
    if (!Number.isFinite(directCost) || directCost < 0) {
      showToast('Enter a valid direct cost.', 'error');
      return;
    }
    setSavingLink(true);
    try {
      const supabase = createClient();
      const payload = {
        supplier_id: sourcingSupplierId,
        product_id: linkForm.product_id,
        supplier_sku: linkForm.supplier_sku.trim() || null,
        supplier_cost: supplierCost,
        direct_cost: directCost,
        supplier_availability: linkForm.supplier_availability,
        supplier_stock_note: linkForm.supplier_stock_note.trim() || null,
        procurement_notes: linkForm.procurement_notes.trim() || null,
        is_preferred: linkForm.is_preferred,
        last_checked_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      if (editingLinkId) {
        const { error } = await supabase
          .from('supplier_products')
          .update(payload)
          .eq('id', editingLinkId);
        if (error) throw error;
        showToast('Sourcing cost updated', 'success');
      } else {
        // If marked preferred, unset other preferred links for the same product.
        if (payload.is_preferred) {
          await supabase
            .from('supplier_products')
            .update({ is_preferred: false })
            .eq('product_id', payload.product_id)
            .neq('supplier_id', sourcingSupplierId);
        }
        const { error } = await supabase.from('supplier_products').insert(payload);
        if (error) throw error;
        showToast('Product linked to supplier', 'success');
      }
      linkDraft.clearStoredDraft();
      clearSession(LINK_OPEN_KEY);
      setLinkModalOpen(false);
      await loadAll();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not save sourcing link';
      showToast(
        /duplicate|unique/i.test(message)
          ? 'This product is already linked to this supplier. Edit the existing link instead.'
          : message,
        'error'
      );
    } finally {
      setSavingLink(false);
    }
  };

  const deleteLink = async (link: SupplierProduct) => {
    if (!window.confirm('Remove this supplier sourcing link?')) return;
    const supabase = createClient();
    const { error } = await supabase.from('supplier_products').delete().eq('id', link.id);
    if (error) {
      showToast(error.message || 'Could not remove link.', 'error');
      return;
    }
    showToast('Sourcing link removed', 'info');
    await loadAll();
  };

  const setPreferred = async (link: SupplierProduct) => {
    const supabase = createClient();
    await supabase
      .from('supplier_products')
      .update({ is_preferred: false })
      .eq('product_id', link.product_id);
    const { error } = await supabase
      .from('supplier_products')
      .update({ is_preferred: true })
      .eq('id', link.id);
    if (error) {
      showToast('Could not set preferred supplier.', 'error');
      return;
    }
    await loadAll();
  };

  const restoringRef = useRef(false);
  useEffect(() => {
    if (loading || restoringRef.current) return;
    restoringRef.current = true;

    const supplierOpen = readSession<{ editingId: string | null }>(SUPPLIER_OPEN_KEY);
    if (supplierOpen) {
      const target = supplierOpen.editingId
        ? suppliers.find((s) => s.id === supplierOpen.editingId)
        : null;
      if (supplierOpen.editingId && target) {
        openEditSupplier(target);
      } else if (!supplierOpen.editingId) {
        openNewSupplier();
      } else {
        clearSession(SUPPLIER_OPEN_KEY);
      }
    }

    const linkOpen = readSession<{
      editingLinkId: string | null;
      supplierId?: string | null;
    }>(LINK_OPEN_KEY);
    const sourcingOpen = readSession<{ supplierId: string }>(SOURCING_OPEN_KEY);
    const sourcingId = linkOpen?.supplierId || sourcingOpen?.supplierId || null;
    if (sourcingId && suppliers.some((s) => s.id === sourcingId)) {
      writeSession(SOURCING_OPEN_KEY, { supplierId: sourcingId });
      setSourcingSupplierId(sourcingId);
      if (linkOpen) {
        const editingLink = linkOpen.editingLinkId
          ? links.find((l) => l.id === linkOpen.editingLinkId && l.supplier_id === sourcingId)
          : null;
        if (linkOpen.editingLinkId && editingLink) {
          setEditingLinkId(editingLink.id);
          setLinkForm({
            product_id: editingLink.product_id,
            supplier_sku: editingLink.supplier_sku || '',
            supplier_cost: String(editingLink.supplier_cost ?? 0),
            direct_cost: String(editingLink.direct_cost ?? 0),
            supplier_availability:
              (editingLink.supplier_availability as AvailabilityStatus) || 'supplier_available',
            supplier_stock_note: editingLink.supplier_stock_note || '',
            procurement_notes: editingLink.procurement_notes || '',
            is_preferred: Boolean(editingLink.is_preferred),
          });
          setLinkModalOpen(true);
        } else if (!linkOpen.editingLinkId) {
          setEditingLinkId(null);
          setLinkForm({ ...EMPTY_LINK, product_id: products[0]?.id || '' });
          setLinkModalOpen(true);
        } else {
          clearSession(LINK_OPEN_KEY);
        }
      }
    } else if (sourcingOpen || linkOpen) {
      clearSession(SOURCING_OPEN_KEY);
      clearSession(LINK_OPEN_KEY);
    }
    // Restore only once after the initial load finishes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, suppliers, links, products]);

  const sourcingSupplier = sourcingSupplierId ? supplierMap.get(sourcingSupplierId) || null : null;
  const supplierLinks = useMemo(
    () => links.filter((l) => l.supplier_id === sourcingSupplierId),
    [links, sourcingSupplierId]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-[30px] sm:text-[34px] tracking-tight text-text-primary">
            Suppliers
          </h1>
          <p className="text-[14px] text-text-secondary mt-1">
            Private supplier directory and sourcing costs. Never shown to customers.
          </p>
        </div>
        <Button variant="primary" onClick={openNewSupplier}>
          <Plus className="w-4 h-4" /> Add Supplier
        </Button>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-border-subtle shadow-card">
        <div className="relative max-w-sm">
          <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search suppliers by name, location, category…"
            className="w-full h-10 pl-9 pr-3 text-[14px] border border-border-subtle rounded-xl focus:outline-none focus:border-royal_purple"
          />
        </div>
      </div>

      {loading ? (
        <div className="h-48 rounded-2xl bg-white border border-border-subtle skeleton-shimmer" />
      ) : filteredSuppliers.length === 0 ? (
        <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-10 text-center">
          <div className="w-14 h-14 rounded-2xl bg-soft_lavender_grey flex items-center justify-center mx-auto mb-4">
            <Truck className="w-6 h-6 text-royal_purple" />
          </div>
          <h2 className="font-display font-bold text-[20px] text-text-primary mb-1.5">
            {suppliers.length === 0 ? 'No suppliers yet' : 'No suppliers match your search'}
          </h2>
          <p className="text-[13.5px] text-text-secondary max-w-md mx-auto mb-5">
            Add your verified suppliers with contact details, payment terms and delivery
            arrangements, then link products with their private cost prices.
          </p>
          {suppliers.length === 0 && (
            <Button variant="primary" onClick={openNewSupplier}>
              <Plus className="w-4 h-4" /> Add your first supplier
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredSuppliers.map((s) => {
            const count = links.filter((l) => l.supplier_id === s.id).length;
            return (
              <div
                key={s.id}
                className="bg-white rounded-2xl border border-border-subtle shadow-card p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-display font-bold text-[18px] text-text-primary">
                        {s.name}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          s.is_active
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-neutral-100 text-neutral-600'
                        }`}
                      >
                        {s.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    {s.contact_person && (
                      <p className="text-[13px] text-text-secondary mt-0.5">{s.contact_person}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditSupplier(s)}
                      className="p-2 text-text-secondary hover:text-royal_purple rounded-lg cursor-pointer"
                      title="Edit supplier"
                      aria-label={`Edit ${s.name}`}
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSupplier(s)}
                      className="p-2 text-text-secondary hover:text-destructive rounded-lg cursor-pointer"
                      title="Delete supplier"
                      aria-label={`Delete ${s.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[13px] text-text-secondary">
                  {s.phone && (
                    <span className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-royal_purple shrink-0" /> {s.phone}
                    </span>
                  )}
                  {s.whatsapp && (
                    <span className="flex items-center gap-2">
                      <MessageCircle className="w-3.5 h-3.5 text-royal_purple shrink-0" /> {s.whatsapp}
                    </span>
                  )}
                  {s.email && (
                    <span className="flex items-center gap-2 break-all">
                      <Mail className="w-3.5 h-3.5 text-royal_purple shrink-0" /> {s.email}
                    </span>
                  )}
                  {s.location && (
                    <span className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-royal_purple shrink-0" /> {s.location}
                    </span>
                  )}
                </div>

                {(s.product_categories ?? []).length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {s.product_categories.map((cat) => (
                      <span
                        key={cat}
                        className="px-2 py-0.5 rounded-full bg-soft_lavender_grey text-[11.5px] font-medium text-text-secondary"
                      >
                        {cat}
                      </span>
                    ))}
                  </div>
                )}

                {(s.payment_terms || s.delivery_arrangements || s.notes) && (
                  <div className="rounded-xl bg-background-lavender p-3 text-[12.5px] text-text-secondary space-y-1">
                    {s.supplier_reference && <p>Ref: {s.supplier_reference}</p>}
                    {s.payment_terms && <p>Payment terms: {s.payment_terms}</p>}
                    {s.delivery_arrangements && <p>Delivery: {s.delivery_arrangements}</p>}
                    {s.notes && <p>Notes: {s.notes}</p>}
                  </div>
                )}

                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-[12.5px] text-text-secondary">
                    {count} product{count === 1 ? '' : 's'} sourced
                  </span>
                  <Button size="sm" variant="outline" onClick={() => openSourcing(s.id)}>
                    <Link2 className="w-3.5 h-3.5" /> Manage Sourcing
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Supplier modal */}
      <Modal
        isOpen={supplierModalOpen}
        onClose={() => closeSupplierModal(false)}
        title={editingSupplierId ? 'Edit Supplier' : 'Add Supplier'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={saveSupplier} className="space-y-4 max-h-[72vh] overflow-y-auto pr-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Supplier / Business Name"
              required
              value={supplierForm.name}
              onChange={(e) => setSupplierForm({ ...supplierForm, name: e.target.value })}
            />
            <Input
              label="Contact Person"
              value={supplierForm.contact_person}
              onChange={(e) => setSupplierForm({ ...supplierForm, contact_person: e.target.value })}
            />
            <Input
              label="Phone"
              value={supplierForm.phone}
              onChange={(e) => setSupplierForm({ ...supplierForm, phone: e.target.value })}
            />
            <Input
              label="WhatsApp"
              value={supplierForm.whatsapp}
              onChange={(e) => setSupplierForm({ ...supplierForm, whatsapp: e.target.value })}
            />
            <Input
              label="Email"
              type="email"
              value={supplierForm.email}
              onChange={(e) => setSupplierForm({ ...supplierForm, email: e.target.value })}
            />
            <Input
              label="Location"
              value={supplierForm.location}
              onChange={(e) => setSupplierForm({ ...supplierForm, location: e.target.value })}
            />
          </div>
          <Input
            label="Product Categories (comma separated)"
            value={supplierForm.product_categories}
            onChange={(e) =>
              setSupplierForm({ ...supplierForm, product_categories: e.target.value })
            }
            hint="e.g. Laptops, Phones, Power banks"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Supplier Reference (optional)"
              value={supplierForm.supplier_reference}
              onChange={(e) =>
                setSupplierForm({ ...supplierForm, supplier_reference: e.target.value })
              }
            />
            <Input
              label="Payment Terms"
              value={supplierForm.payment_terms}
              onChange={(e) => setSupplierForm({ ...supplierForm, payment_terms: e.target.value })}
              hint="e.g. 50% deposit, balance on delivery"
            />
          </div>
          <div>
            <label htmlFor="sup-delivery" className="block text-[13px] font-medium text-text-primary mb-1">
              Delivery Arrangements
            </label>
            <textarea
              id="sup-delivery"
              rows={2}
              value={supplierForm.delivery_arrangements}
              onChange={(e) =>
                setSupplierForm({ ...supplierForm, delivery_arrangements: e.target.value })
              }
              className="w-full p-3 rounded-xl border border-border-subtle text-[13.5px] focus:outline-none focus:border-royal_purple"
            />
          </div>
          <div>
            <label htmlFor="sup-notes" className="block text-[13px] font-medium text-text-primary mb-1">
              Notes
            </label>
            <textarea
              id="sup-notes"
              rows={2}
              value={supplierForm.notes}
              onChange={(e) => setSupplierForm({ ...supplierForm, notes: e.target.value })}
              className="w-full p-3 rounded-xl border border-border-subtle text-[13.5px] focus:outline-none focus:border-royal_purple"
            />
          </div>
          <label className="flex items-center gap-2 text-[14px] cursor-pointer">
            <input
              type="checkbox"
              checked={supplierForm.is_active}
              onChange={(e) => setSupplierForm({ ...supplierForm, is_active: e.target.checked })}
              className="accent-[#5B2E91]"
            />
            Active supplier
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => closeSupplierModal(true)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={savingSupplier}>
              {editingSupplierId ? 'Save Changes' : 'Add Supplier'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Sourcing modal (supplier-linked products) */}
      <Modal
        isOpen={Boolean(sourcingSupplierId)}
        onClose={closeSourcingModal}
        title={`Sourcing — ${sourcingSupplier?.name || ''}`}
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] text-text-secondary">
              Private cost data — admin only. Profit estimate = selling price − supplier cost −
              direct cost.
            </p>
            <Button size="sm" variant="primary" onClick={() => openNewLink(sourcingSupplierId!)}>
              <Plus className="w-4 h-4" /> Link Product
            </Button>
          </div>

          {supplierLinks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-subtle p-8 text-center text-[13.5px] text-text-secondary">
              No products linked to this supplier yet. Link a product with its supplier cost and
              availability.
            </div>
          ) : (
            <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
              {supplierLinks.map((link) => {
                const product = productMap.get(link.product_id);
                const sellingPrice = product ? getEffectivePrice(product as Product) : 0;
                const profit = sellingPrice - Number(link.supplier_cost) - Number(link.direct_cost);
                return (
                  <div
                    key={link.id}
                    className="rounded-xl border border-border-subtle p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-[14px] text-text-primary">
                          {product?.title || 'Product'}
                        </p>
                        {link.is_preferred && (
                          <span className="px-2 py-0.5 rounded-full bg-champagne_gold-soft text-[10.5px] font-semibold text-text-primary">
                            Preferred
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                            link.supplier_availability === 'in_stock'
                              ? 'bg-emerald-50 text-emerald-700'
                              : link.supplier_availability === 'out_of_stock'
                              ? 'bg-red-50 text-red-700'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {link.supplier_availability === 'in_stock'
                            ? 'In Stock'
                            : link.supplier_availability === 'out_of_stock'
                            ? 'Out of Stock'
                            : 'Supplier Available'}
                        </span>
                      </div>
                      <p className="text-[12.5px] text-text-secondary">
                        Supplier cost {formatCurrency(Number(link.supplier_cost))} · Direct cost{' '}
                        {formatCurrency(Number(link.direct_cost))} · Selling price{' '}
                        {formatCurrency(sellingPrice)}
                      </p>
                      <p
                        className={`text-[12.5px] font-semibold ${
                          profit >= 0 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        Estimated profit per unit: {formatCurrency(profit)}
                      </p>
                      {(link.supplier_sku || link.supplier_stock_note || link.procurement_notes) && (
                        <p className="text-[12px] text-text-secondary">
                          {[
                            link.supplier_sku ? `SKU: ${link.supplier_sku}` : '',
                            link.supplier_stock_note,
                            link.procurement_notes,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                      {link.last_checked_at && (
                        <p className="text-[11px] text-text-secondary">
                          Last checked {new Date(link.last_checked_at).toLocaleDateString('en-NG')}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {!link.is_preferred && (
                        <Button size="sm" variant="ghost" onClick={() => setPreferred(link)}>
                          Set Preferred
                        </Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => openEditLink(link)}>
                        Edit
                      </Button>
                      <button
                        type="button"
                        onClick={() => deleteLink(link)}
                        className="p-2 text-text-secondary hover:text-destructive rounded-lg cursor-pointer"
                        aria-label="Remove sourcing link"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Link form */}
          {linkModalOpen && (
            <form
              onSubmit={saveLink}
              className="rounded-xl border border-royal_purple/25 bg-royal_purple-soft/30 p-4 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-[16px] text-text-primary">
                  {editingLinkId ? 'Edit Sourcing Link' : 'Link a Product'}
                </h3>
                <button
                  type="button"
                  onClick={() => closeLinkForm(true)}
                  className="text-[12.5px] font-semibold text-text-secondary hover:text-text-primary cursor-pointer"
                >
                  Cancel
                </button>
              </div>
              <div>
                <label htmlFor="link-product" className="block text-[13px] font-medium text-text-primary mb-1">
                  Product
                </label>
                <select
                  id="link-product"
                  value={linkForm.product_id}
                  onChange={(e) => setLinkForm({ ...linkForm, product_id: e.target.value })}
                  disabled={Boolean(editingLinkId)}
                  className="w-full h-11 px-3 rounded-xl border border-border-subtle bg-white text-[14px] disabled:opacity-60"
                >
                  <option value="">Select product</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
                {products.length === 0 && (
                  <p className="text-[12px] text-amber-700 mt-1">
                    No products exist yet. Add products first in Products.
                  </p>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Supplier Cost (₦)"
                  type="number"
                  min="0"
                  step="0.01"
                  value={linkForm.supplier_cost}
                  onChange={(e) => setLinkForm({ ...linkForm, supplier_cost: e.target.value })}
                />
                <Input
                  label="Direct Cost (₦, shipping/fees etc.)"
                  type="number"
                  min="0"
                  step="0.01"
                  value={linkForm.direct_cost}
                  onChange={(e) => setLinkForm({ ...linkForm, direct_cost: e.target.value })}
                />
                <Input
                  label="Supplier SKU (optional)"
                  value={linkForm.supplier_sku}
                  onChange={(e) => setLinkForm({ ...linkForm, supplier_sku: e.target.value })}
                />
                <div>
                  <label htmlFor="link-availability" className="block text-[13px] font-medium text-text-primary mb-1">
                    Supplier Availability
                  </label>
                  <select
                    id="link-availability"
                    value={linkForm.supplier_availability}
                    onChange={(e) =>
                      setLinkForm({
                        ...linkForm,
                        supplier_availability: e.target.value as AvailabilityStatus,
                      })
                    }
                    className="w-full h-11 px-3 rounded-xl border border-border-subtle bg-white text-[14px]"
                  >
                    <option value="in_stock">In Stock</option>
                    <option value="supplier_available">Supplier Available</option>
                    <option value="out_of_stock">Out of Stock</option>
                  </select>
                </div>
              </div>
              <Input
                label="Supplier Stock Note (optional)"
                value={linkForm.supplier_stock_note}
                onChange={(e) =>
                  setLinkForm({ ...linkForm, supplier_stock_note: e.target.value })
                }
              />
              <div>
                <label htmlFor="link-notes" className="block text-[13px] font-medium text-text-primary mb-1">
                  Procurement Notes (optional)
                </label>
                <textarea
                  id="link-notes"
                  rows={2}
                  value={linkForm.procurement_notes}
                  onChange={(e) =>
                    setLinkForm({ ...linkForm, procurement_notes: e.target.value })
                  }
                  className="w-full p-3 rounded-xl border border-border-subtle text-[13.5px]"
                />
              </div>
              <label className="flex items-center gap-2 text-[13.5px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={linkForm.is_preferred}
                  onChange={(e) => setLinkForm({ ...linkForm, is_preferred: e.target.checked })}
                  className="accent-[#5B2E91]"
                />
                Preferred supplier for this product
              </label>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => closeLinkForm(true)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" isLoading={savingLink}>
                  {editingLinkId ? 'Save Link' : 'Add Link'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </Modal>
    </div>
  );
}
