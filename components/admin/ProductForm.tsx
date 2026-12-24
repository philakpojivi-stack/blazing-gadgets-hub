'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ImageIcon, Save, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/context/ToastContext';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { formatCurrency, slugify } from '@/lib/utils';
import type { AvailabilityStatus, Category, Product, ProductSpecification } from '@/types';

const RichTextEditor = dynamic(
  () => import('@/components/admin/RichTextEditor').then((m) => m.RichTextEditor),
  { ssr: false, loading: () => <div className="h-48 rounded-xl skeleton-shimmer" /> }
);

function linesToList(value: string): string[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function listToLines(values: string[] | null | undefined): string {
  return (values ?? []).join('\n');
}

function specsToText(specs: ProductSpecification[] | null | undefined): string {
  return (specs ?? []).map((s) => `${s.label}: ${s.value}`).join('\n');
}

function textToSpecs(value: string): ProductSpecification[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const idx = line.indexOf(':');
      if (idx === -1) return { label: line, value: '' };
      return { label: line.slice(0, idx).trim(), value: line.slice(idx + 1).trim() };
    })
    .filter((s) => s.label.length > 0);
}

const AVAILABILITY_OPTIONS: Array<{ value: AvailabilityStatus; label: string }> = [
  { value: 'in_stock', label: 'In Stock' },
  { value: 'supplier_available', label: 'Available from Supplier' },
  { value: 'out_of_stock', label: 'Out of Stock' },
];

interface ProductFormProps {
  productId?: string;
}

/** Unsaved new-product work is kept here so a page refresh never loses it. */
const DRAFT_KEY = 'bg_new_product_draft';

export function ProductForm({ productId }: ProductFormProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const isEdit = Boolean(productId);

  const [loading, setLoading] = useState(isEdit);
  const [categories, setCategories] = useState<Category[]>([]);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [brand, setBrand] = useState('');
  const [sku, setSku] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [status, setStatus] = useState<'draft' | 'active'>('draft');
  const [isFeatured, setIsFeatured] = useState(false);
  const [availabilityStatus, setAvailabilityStatus] = useState<AvailabilityStatus>('in_stock');
  const [price, setPrice] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [salePrice, setSalePrice] = useState('');
  const [stock, setStock] = useState('0');
  const [trackInventory, setTrackInventory] = useState(true);
  const [allowBackorders, setAllowBackorders] = useState(false);
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [keyFeatures, setKeyFeatures] = useState('');
  const [useCases, setUseCases] = useState('');
  const [compatibility, setCompatibility] = useState('');
  const [packageContents, setPackageContents] = useState('');
  const [specifications, setSpecifications] = useState('');
  const [warrantyInfo, setWarrantyInfo] = useState('');
  const [deliveryInfo, setDeliveryInfo] = useState('');
  const [supplierNote, setSupplierNote] = useState('');
  const [tags, setTags] = useState('');
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const draftHydratedRef = useRef(false);

  const primaryCategories = useMemo(
    () => categories.filter((c) => !c.parent_id).sort((a, b) => a.sort_order - b.sort_order),
    [categories]
  );

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    let active = true;
    const supabase = createClient();

    // Restore an unsaved draft (new products only) before anything else.
    if (!productId) {
      try {
        const raw = window.localStorage.getItem(DRAFT_KEY);
        if (raw) {
          const d = JSON.parse(raw) as Record<string, unknown>;
          const s = (key: string): string => (typeof d[key] === 'string' ? (d[key] as string) : '');
          const b = (key: string): boolean => d[key] === true;
          setTitle(s('title'));
          setSlug(s('slug'));
          setBrand(s('brand'));
          setSku(s('sku'));
          setCategoryId(s('categoryId'));
          setStatus(d['status'] === 'active' ? 'active' : 'draft');
          setIsFeatured(b('isFeatured'));
          setAvailabilityStatus(
            (['in_stock', 'supplier_available', 'out_of_stock'].includes(s('availabilityStatus'))
              ? s('availabilityStatus')
              : 'in_stock') as AvailabilityStatus
          );
          setPrice(s('price'));
          setCostPrice(s('costPrice'));
          setSalePrice(s('salePrice'));
          setStock(s('stock') || '0');
          setTrackInventory(d['trackInventory'] !== false);
          setAllowBackorders(b('allowBackorders'));
          setShortDescription(s('shortDescription'));
          setDescription(s('description'));
          setKeyFeatures(s('keyFeatures'));
          setUseCases(s('useCases'));
          setCompatibility(s('compatibility'));
          setPackageContents(s('packageContents'));
          setSpecifications(s('specifications'));
          setWarrantyInfo(s('warrantyInfo'));
          setDeliveryInfo(s('deliveryInfo'));
          setSupplierNote(s('supplierNote'));
          setTags(s('tags'));
          setMetaTitle(s('metaTitle'));
          setMetaDescription(s('metaDescription'));
          if (Array.isArray(d['images'])) {
            setImages((d['images'] as unknown[]).filter((v): v is string => typeof v === 'string'));
          }
        }
      } catch {
        // Corrupt draft — ignore it.
      }
      draftHydratedRef.current = true;
    }

    const load = async () => {
      const { data: catData } = await supabase
        .from('categories')
        .select('*')
        .order('sort_order', { ascending: true });
      if (active && catData) setCategories(catData as Category[]);

      if (productId) {
        const { data: product, error } = await supabase
          .from('products')
          .select('*, images:product_images(*)')
          .eq('id', productId)
          .maybeSingle();
        if (!active) return;
        if (error || !product) {
          showToast('Product could not be loaded', 'error');
          setLoading(false);
          return;
        }
        const p = product as Product;
        setTitle(p.title || '');
        setSlug(p.slug || '');
        setBrand(p.brand || '');
        setSku(p.sku || '');
        setCategoryId(p.category_id || '');
        setStatus((p.status as 'draft' | 'active') === 'active' ? 'active' : 'draft');
        setIsFeatured(Boolean(p.is_featured));
        setAvailabilityStatus((p.availability_status as AvailabilityStatus) || 'in_stock');
        setPrice(String(p.price ?? ''));
        {
          const { data: costRow } = await supabase
            .from('product_costs')
            .select('cost_price')
            .eq('product_id', productId)
            .maybeSingle();
          setCostPrice(
            costRow && costRow.cost_price !== null && costRow.cost_price !== undefined
              ? String(costRow.cost_price)
              : ''
          );
        }
        setSalePrice(p.sale_price !== null && p.sale_price !== undefined ? String(p.sale_price) : '');
        setStock(String(p.stock_quantity ?? 0));
        setTrackInventory(p.track_inventory !== false);
        setAllowBackorders(Boolean(p.allow_backorders));
        setShortDescription(p.short_description || '');
        setDescription(p.description || '');
        setKeyFeatures(listToLines(p.key_features));
        setUseCases(listToLines(p.use_cases));
        setCompatibility(listToLines(p.compatibility));
        setPackageContents(listToLines(p.package_contents));
        setSpecifications(specsToText(p.specifications));
        setWarrantyInfo(p.warranty_info || '');
        setDeliveryInfo(p.delivery_info || '');
        setSupplierNote(p.supplier_note || '');
        setTags((p.tags ?? []).join(', '));
        setMetaTitle(p.meta_title || '');
        setMetaDescription(p.meta_description || '');
        setImages(
          [...(p.images ?? [])]
            .sort((a, b) => a.sort_order - b.sort_order)
            .map((img) => img.image_url)
        );
      }
      if (active) setLoading(false);
    };

    void load();
    return () => {
      active = false;
    };
  }, [productId, showToast]);

  // Persist unsaved new-product work to localStorage so an accidental reload
  // or navigation never loses the form contents.
  useEffect(() => {
    if (isEdit || loading || !draftHydratedRef.current) return;
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({
            title,
            slug,
            brand,
            sku,
            categoryId,
            status,
            isFeatured,
            availabilityStatus,
            price,
            costPrice,
            salePrice,
            stock,
            trackInventory,
            allowBackorders,
            shortDescription,
            description,
            keyFeatures,
            useCases,
            compatibility,
            packageContents,
            specifications,
            warrantyInfo,
            deliveryInfo,
            supplierNote,
            tags,
            metaTitle,
            metaDescription,
            images,
          })
        );
      } catch {
        // Storage may be unavailable (private mode) — saving still works.
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [
    isEdit,
    loading,
    title,
    slug,
    brand,
    sku,
    categoryId,
    status,
    isFeatured,
    availabilityStatus,
    price,
    costPrice,
    salePrice,
    stock,
    trackInventory,
    allowBackorders,
    shortDescription,
    description,
    keyFeatures,
    useCases,
    compatibility,
    packageContents,
    specifications,
    warrantyInfo,
    deliveryInfo,
    supplierNote,
    tags,
    metaTitle,
    metaDescription,
    images,
  ]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files).slice(0, Math.max(0, 10 - images.length))) {
        const formData = new FormData();
        formData.append('file', file);
        const res = await fetch('/api/admin/products/upload', {
          method: 'POST',
          body: formData,
        });
        const data = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
        if (!res.ok || !data?.url) {
          showToast(data?.error || `Upload failed for ${file.name}`, 'error');
          continue;
        }
        uploadedUrls.push(data.url);
      }
      if (uploadedUrls.length > 0) {
        setImages((prev) => [...prev, ...uploadedUrls].slice(0, 10));
        showToast(`${uploadedUrls.length} image(s) uploaded`, 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Image upload failed', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const validate = (targetStatus: 'draft' | 'active'): string | null => {
    if (!title.trim()) return 'Product title is required.';
    if (!slug.trim()) return 'URL slug is required.';
    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice < 0) return 'Enter a valid retail price.';
    if (costPrice.trim() !== '') {
      const numericCost = Number(costPrice);
      if (!Number.isFinite(numericCost) || numericCost < 0) {
        return 'Enter a valid cost price (0 or more).';
      }
    }
    if (targetStatus === 'active') {
      if (!shortDescription.trim()) return 'Add a short description before publishing.';
      if (linesToList(keyFeatures).length === 0) return 'Add at least one key benefit/feature.';
      if (!description.trim()) return 'Add a detailed description before publishing.';
    }
    if (salePrice.trim()) {
      const sp = Number(salePrice);
      if (!Number.isFinite(sp) || sp < 0) return 'Enter a valid discounted price.';
      if (sp >= numericPrice) return 'Discounted price must be lower than the retail price.';
    }
    return null;
  };

  const handleSave = async (targetStatus: 'draft' | 'active') => {
    const validationError = validate(targetStatus);
    if (validationError) {
      showToast(validationError, 'error');
      return;
    }
    if (!isSupabaseConfigured()) {
      showToast('Supabase is not configured.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        product: {
          title: title.trim(),
          slug: slug.trim(),
          brand: brand.trim(),
          sku: sku.trim(),
          category_id: categoryId || null,
          status: targetStatus,
          is_featured: isFeatured,
          availability_status: availabilityStatus,
          price: Number(price),
          sale_price: salePrice.trim() ? Number(salePrice) : null,
          stock_quantity: Math.max(0, Math.floor(Number(stock) || 0)),
          track_inventory: trackInventory,
          allow_backorders: allowBackorders,
          short_description: shortDescription.trim(),
          description: description.trim(),
          key_features: linesToList(keyFeatures),
          use_cases: linesToList(useCases),
          compatibility: linesToList(compatibility),
          package_contents: linesToList(packageContents),
          specifications: textToSpecs(specifications),
          warranty_info: warrantyInfo.trim(),
          delivery_info: deliveryInfo.trim(),
          supplier_note: supplierNote.trim(),
          tags,
          meta_title: metaTitle.trim(),
          meta_description: metaDescription.trim(),
        },
        images,
        costPrice: costPrice.trim() === '' ? null : Number(costPrice),
      };

      const res = await fetch(
        isEdit ? `/api/admin/products/${productId}` : '/api/admin/products',
        {
          method: isEdit ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        partial?: boolean;
      } | null;

      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || 'Failed to save product. Please try again.');
      }

      if (data.partial) {
        // The product itself was saved; only images or cost price failed.
        showToast(data.error || 'Saved with warnings.', 'error');
        router.push('/admin/products');
        return;
      }

      if (!isEdit) {
        try {
          window.localStorage.removeItem(DRAFT_KEY);
        } catch {
          // Ignore storage errors.
        }
      }

      showToast(
        targetStatus === 'active'
          ? isEdit
            ? 'Product updated and published'
            : 'Product published to storefront'
          : 'Saved as draft',
        'success'
      );
      router.push('/admin/products');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save product', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl space-y-4">
        <div className="h-10 w-56 rounded-lg skeleton-shimmer" />
        <div className="h-56 rounded-2xl skeleton-shimmer" />
        <div className="h-72 rounded-2xl skeleton-shimmer" />
      </div>
    );
  }

  const sectionClass = 'bg-white rounded-2xl border border-border-subtle shadow-card p-6 space-y-5';
  const helperClass = 'text-[12px] text-text-secondary leading-relaxed';

  const numericPrice = Number(price);
  const numericSale = Number(salePrice);
  const numericCost = costPrice.trim() === '' ? null : Number(costPrice);
  const effectiveSellingPrice =
    salePrice.trim() !== '' &&
    Number.isFinite(numericSale) &&
    Number.isFinite(numericPrice) &&
    numericSale < numericPrice
      ? numericSale
      : numericPrice;
  const costPreview =
    price.trim() !== '' &&
    numericCost !== null &&
    Number.isFinite(numericPrice) &&
    Number.isFinite(numericCost) &&
    numericCost >= 0 &&
    numericPrice >= 0
      ? {
          sellingPrice: effectiveSellingPrice,
          cost: numericCost,
          profit: effectiveSellingPrice - numericCost,
          margin:
            effectiveSellingPrice > 0
              ? ((effectiveSellingPrice - numericCost) / effectiveSellingPrice) * 100
              : 0,
        }
      : null;

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/products"
            className="p-2 rounded-lg bg-white border border-border-subtle text-text-secondary hover:text-royal_purple"
            aria-label="Back to products"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <h1 className="font-display font-extrabold text-[28px] sm:text-[32px] tracking-tight text-text-primary">
              {isEdit ? 'Edit Product' : 'Add Product'}
            </h1>
            <p className="text-[13px] text-text-secondary">
              {isEdit
                ? 'Update product information, availability and images.'
                : 'Create a new product. Publish only when details are verified.'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <Button type="button" variant="outline" isLoading={saving} onClick={() => handleSave('draft')}>
            Save Draft
          </Button>
          <Button type="button" variant="primary" isLoading={saving} onClick={() => handleSave('active')}>
            <Save className="w-4 h-4" />
            {status === 'active' && isEdit ? 'Save & Keep Published' : 'Publish Product'}
          </Button>
        </div>
      </div>

      <div className={sectionClass}>
        <h2 className="font-display font-bold text-[19px] text-text-primary">Core Details</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Product Title"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!isEdit) setSlug(slugify(e.target.value));
            }}
          />
          <Input
            label="URL Slug"
            value={slug}
            onChange={(e) => setSlug(slugify(e.target.value))}
            hint="Lowercase letters, numbers and hyphens only."
          />
          <Input label="Brand (optional)" value={brand} onChange={(e) => setBrand(e.target.value)} />
          <Input label="SKU / Product Code (optional)" value={sku} onChange={(e) => setSku(e.target.value)} />
        </div>

        <div>
          <label htmlFor="product-category" className="block text-[13px] font-medium text-text-primary mb-1.5">
            Category
          </label>
          <select
            id="product-category"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="w-full h-11 px-3 rounded-xl border border-border-subtle bg-white text-[14px] text-text-primary focus:outline-none focus:border-royal_purple focus:ring-2 focus:ring-royal_purple/15"
          >
            <option value="">No category</option>
            {primaryCategories.map((primary) => {
              const children = categories
                .filter((c) => c.parent_id === primary.id)
                .sort((a, b) => a.sort_order - b.sort_order);
              return (
                <React.Fragment key={primary.id}>
                  <option value={primary.id}>{primary.name}</option>
                  {children.map((child) => (
                    <option key={child.id} value={child.id}>
                      {'\u00A0\u00A0'}— {child.name}
                    </option>
                  ))}
                </React.Fragment>
              );
            })}
          </select>
          {primaryCategories.length === 0 && (
            <p className={`${helperClass} mt-1`}>
              No categories found.{' '}
              <Link href="/admin/categories" className="text-royal_purple hover:underline">
                Create one first
              </Link>
              .
            </p>
          )}
        </div>

        <Input
          label="Short Description"
          value={shortDescription}
          onChange={(e) => setShortDescription(e.target.value)}
          hint="One or two clear sentences shown on product cards and at the top of the product page."
        />

        <div>
          <label className="block text-[13px] font-medium text-text-primary mb-1.5">
            Detailed Description
          </label>
          <RichTextEditor value={description} onChange={setDescription} />
        </div>
      </div>

      <div className={sectionClass}>
        <div>
          <h2 className="font-display font-bold text-[19px] text-text-primary">
            Pricing, Availability &amp; Visibility
          </h2>
          <p className={`${helperClass} mt-1`}>
            Only use a discounted price for genuine markdowns. Leave it blank otherwise. Cost
            price is admin-only and is never shown to customers.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Input
            label="Retail Price (₦)"
            type="number"
            min="0"
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
          <Input
            label="Cost Price (₦)"
            type="number"
            min="0"
            step="0.01"
            value={costPrice}
            onChange={(e) => setCostPrice(e.target.value)}
            hint="Admin-only cost used for profit."
          />
          <Input
            label="Discounted Price (₦, optional)"
            type="number"
            min="0"
            step="0.01"
            value={salePrice}
            onChange={(e) => setSalePrice(e.target.value)}
          />
          <Input
            label="Stock Quantity"
            type="number"
            min="0"
            step="1"
            value={stock}
            onChange={(e) => setStock(e.target.value)}
          />
        </div>

        {costPreview && (
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
              costPreview.profit >= 0
                ? 'border-emerald-200 bg-emerald-50/70'
                : 'border-red-200 bg-red-50/70'
            }`}
          >
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                Profit per unit
              </p>
              <p className="text-[12px] text-text-secondary mt-0.5">
                {formatCurrency(costPreview.sellingPrice)} selling price &minus;{' '}
                {formatCurrency(costPreview.cost)} cost
              </p>
            </div>
            <div className="text-right">
              <p
                className={`font-display text-[22px] font-bold ${
                  costPreview.profit >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {formatCurrency(costPreview.profit)}
              </p>
              <p className="text-[12px] text-text-secondary">
                {costPreview.margin.toFixed(1)}% margin
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="product-availability" className="block text-[13px] font-medium text-text-primary mb-1.5">
              Availability Status
            </label>
            <select
              id="product-availability"
              value={availabilityStatus}
              onChange={(e) => setAvailabilityStatus(e.target.value as AvailabilityStatus)}
              className="w-full h-11 px-3 rounded-xl border border-border-subtle bg-white text-[14px] text-text-primary focus:outline-none focus:border-royal_purple"
            >
              {AVAILABILITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="product-status" className="block text-[13px] font-medium text-text-primary mb-1.5">
              Product Visibility
            </label>
            <select
              id="product-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as 'draft' | 'active')}
              className="w-full h-11 px-3 rounded-xl border border-border-subtle bg-white text-[14px] text-text-primary focus:outline-none focus:border-royal_purple"
            >
              <option value="draft">Draft — hidden from storefront</option>
              <option value="active">Active — visible on storefront</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="flex items-start gap-2.5 p-3.5 rounded-xl border border-border-subtle bg-background-lavender cursor-pointer">
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
              className="mt-0.5 accent-[#5B2E91]"
            />
            <span>
              <span className="block text-[13px] font-semibold text-text-primary">Featured</span>
              <span className="block text-[11px] text-text-secondary">Show in featured sections</span>
            </span>
          </label>
          <label className="flex items-start gap-2.5 p-3.5 rounded-xl border border-border-subtle bg-background-lavender cursor-pointer">
            <input
              type="checkbox"
              checked={trackInventory}
              onChange={(e) => setTrackInventory(e.target.checked)}
              className="mt-0.5 accent-[#5B2E91]"
            />
            <span>
              <span className="block text-[13px] font-semibold text-text-primary">Track inventory</span>
              <span className="block text-[11px] text-text-secondary">Deduct stock on payment</span>
            </span>
          </label>
          <label className="flex items-start gap-2.5 p-3.5 rounded-xl border border-border-subtle bg-background-lavender cursor-pointer">
            <input
              type="checkbox"
              checked={allowBackorders}
              onChange={(e) => setAllowBackorders(e.target.checked)}
              className="mt-0.5 accent-[#5B2E91]"
            />
            <span>
              <span className="block text-[13px] font-semibold text-text-primary">Allow backorders</span>
              <span className="block text-[11px] text-text-secondary">Only if confirmed possible</span>
            </span>
          </label>
        </div>
        <p className={helperClass}>
          Set availability to &ldquo;Available from Supplier&rdquo; only for items you can genuinely
          source through a verified supplier. Out-of-stock products stay visible but cannot be added
          to cart.
        </p>
      </div>

      <div className={sectionClass}>
        <h2 className="font-display font-bold text-[19px] text-text-primary">Media (up to 10 images)</h2>
        <label className="flex flex-col items-center justify-center border-2 border-dashed border-border-subtle rounded-xl p-8 cursor-pointer hover:border-royal_purple/50 transition-colors">
          <Upload className="w-7 h-7 text-royal_purple mb-2" />
          <span className="text-[14px] font-semibold text-text-primary">
            {uploading ? 'Uploading…' : 'Click to upload product images'}
          </span>
          <span className="text-[12px] text-text-secondary mt-1">
            PNG, JPG or WebP — the first image is the main image
          </span>
          <input
            type="file"
            multiple
            accept="image/*"
            onChange={handleImageUpload}
            className="hidden"
            disabled={uploading || images.length >= 10}
          />
        </label>

        {images.length > 0 ? (
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
            {images.map((url, idx) => (
              <div
                key={`${url}-${idx}`}
                className="relative aspect-square rounded-xl overflow-hidden border border-border-subtle bg-soft_lavender_grey"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt="" className="w-full h-full object-cover" />
                {idx === 0 && (
                  <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-royal_purple text-white text-[10px] font-semibold">
                    Main
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label="Remove image"
                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-2 text-[13px] text-text-secondary">
            <ImageIcon className="w-4 h-4" /> No images uploaded yet. Upload the actual product
            photo — never use random stock images that misrepresent the product.
          </div>
        )}
      </div>

      <div className={sectionClass}>
        <div>
          <h2 className="font-display font-bold text-[19px] text-text-primary">
            Product Framework Details
          </h2>
          <p className={`${helperClass} mt-1`}>
            Enter one item per line. Leave blank rather than guessing — never invent compatibility,
            runtime, capacity or warranty claims.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pf-features" className="block text-[13px] font-medium text-text-primary mb-1.5">
              Key Benefits / Features (one per line)
            </label>
            <textarea
              id="pf-features"
              rows={5}
              value={keyFeatures}
              onChange={(e) => setKeyFeatures(e.target.value)}
              className="w-full p-3 rounded-xl border border-border-subtle text-[13.5px] focus:outline-none focus:border-royal_purple"
            />
          </div>
          <div>
            <label htmlFor="pf-usecases" className="block text-[13px] font-medium text-text-primary mb-1.5">
              Everyday Use Cases (one per line)
            </label>
            <textarea
              id="pf-usecases"
              rows={5}
              value={useCases}
              onChange={(e) => setUseCases(e.target.value)}
              className="w-full p-3 rounded-xl border border-border-subtle text-[13.5px] focus:outline-none focus:border-royal_purple"
            />
          </div>
          <div>
            <label htmlFor="pf-compat" className="block text-[13px] font-medium text-text-primary mb-1.5">
              Compatibility (one per line, verified only)
            </label>
            <textarea
              id="pf-compat"
              rows={4}
              value={compatibility}
              onChange={(e) => setCompatibility(e.target.value)}
              className="w-full p-3 rounded-xl border border-border-subtle text-[13.5px] focus:outline-none focus:border-royal_purple"
            />
          </div>
          <div>
            <label htmlFor="pf-package" className="block text-[13px] font-medium text-text-primary mb-1.5">
              Package Contents (one per line)
            </label>
            <textarea
              id="pf-package"
              rows={4}
              value={packageContents}
              onChange={(e) => setPackageContents(e.target.value)}
              className="w-full p-3 rounded-xl border border-border-subtle text-[13.5px] focus:outline-none focus:border-royal_purple"
            />
          </div>
        </div>
        <div>
          <label htmlFor="pf-specs" className="block text-[13px] font-medium text-text-primary mb-1.5">
            Technical Specifications (one per line as Label: Value)
          </label>
          <textarea
            id="pf-specs"
            rows={5}
            value={specifications}
            onChange={(e) => setSpecifications(e.target.value)}
            placeholder={'Display: 14-inch FHD\nBattery: 5,000 mAh'}
            className="w-full p-3 rounded-xl border border-border-subtle text-[13.5px] font-mono focus:outline-none focus:border-royal_purple"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pf-warranty" className="block text-[13px] font-medium text-text-primary mb-1.5">
              Verified Warranty Information
            </label>
            <textarea
              id="pf-warranty"
              rows={3}
              value={warrantyInfo}
              onChange={(e) => setWarrantyInfo(e.target.value)}
              placeholder="Only enter warranty terms confirmed for this product"
              className="w-full p-3 rounded-xl border border-border-subtle text-[13.5px] focus:outline-none focus:border-royal_purple"
            />
          </div>
          <div>
            <label htmlFor="pf-delivery" className="block text-[13px] font-medium text-text-primary mb-1.5">
              Delivery Information (optional)
            </label>
            <textarea
              id="pf-delivery"
              rows={3}
              value={deliveryInfo}
              onChange={(e) => setDeliveryInfo(e.target.value)}
              placeholder="e.g. Dispatched from supplier within confirmed lead time"
              className="w-full p-3 rounded-xl border border-border-subtle text-[13.5px] focus:outline-none focus:border-royal_purple"
            />
          </div>
        </div>
        <div>
          <label htmlFor="pf-supplier-note" className="block text-[13px] font-medium text-text-primary mb-1.5">
            Supplier / Sourcing Note (optional)
          </label>
          <textarea
            id="pf-supplier-note"
            rows={2}
            value={supplierNote}
            onChange={(e) => setSupplierNote(e.target.value)}
            placeholder="e.g. Sourced from verified supplier — confirm availability before dispatch"
            className="w-full p-3 rounded-xl border border-border-subtle text-[13.5px] focus:outline-none focus:border-royal_purple"
          />
        </div>
      </div>

      <div className={sectionClass}>
        <h2 className="font-display font-bold text-[19px] text-text-primary">
          Tags &amp; Search Listing
        </h2>
        <Input
          label="Tags (comma separated)"
          value={tags}
          onChange={(e) => setTags(e.target.value)}
          placeholder="e.g. laptop, student, remote work"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input label="Meta Title (optional)" value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} />
          <Input
            label="Meta Description (optional)"
            value={metaDescription}
            onChange={(e) => setMetaDescription(e.target.value)}
          />
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-3">
        <Link
          href="/admin/products"
          className="inline-flex items-center h-11 px-5 rounded-xl border border-border-subtle bg-white text-[14px] font-semibold text-text-primary hover:border-royal_purple/40"
        >
          Cancel
        </Link>
        <Button type="button" variant="outline" isLoading={saving} onClick={() => handleSave('draft')}>
          Save Draft
        </Button>
        <Button type="button" variant="primary" isLoading={saving} onClick={() => handleSave('active')}>
          <Save className="w-4 h-4" />
          {status === 'active' && isEdit ? 'Save & Keep Published' : 'Publish Product'}
        </Button>
      </div>
    </div>
  );
}
