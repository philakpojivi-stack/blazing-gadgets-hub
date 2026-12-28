'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ImageIcon, Save, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { AutoSaveStatus } from '@/components/admin/AutoSaveStatus';
import { ProductVariationsEditor } from '@/components/admin/ProductVariationsEditor';
import { useToast } from '@/context/ToastContext';
import { useAutoSave } from '@/hooks/useAutoSave';
import { clearDraft, readDraft, writeDraft } from '@/lib/admin-drafts';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { isValidVideoUrl } from '@/lib/video-url';
import { isValidSourceUrl } from '@/lib/source-links';
import {
  getVariationSavePayload,
  hasSkippedVariationDrafts,
  normalizeOptionDrafts,
  normalizeVariantDrafts,
  reconcileVariantDrafts,
  type OptionDraft,
  type VariantDraft,
} from '@/lib/product-variations';
import { formatCurrency, slugify } from '@/lib/utils';
import { flattenCategoryOptions } from '@/lib/categories';
import type {
  AvailabilityStatus,
  Category,
  Product,
  ProductCondition,
  ProductOption,
  ProductSpecification,
  ProductVariant,
} from '@/types';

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

interface ProductFormValues {
  title: string;
  slug: string;
  brand: string;
  sku: string;
  categoryId: string;
  status: 'draft' | 'active';
  isFeatured: boolean;
  availabilityStatus: AvailabilityStatus;
  condition: ProductCondition;
  isInternational: boolean;
  price: string;
  costPrice: string;
  salePrice: string;
  stock: string;
  trackInventory: boolean;
  allowBackorders: boolean;
  shortDescription: string;
  description: string;
  keyFeatures: string;
  useCases: string;
  compatibility: string;
  packageContents: string;
  specifications: string;
  warrantyInfo: string;
  deliveryInfo: string;
  supplierNote: string;
  tags: string;
  metaTitle: string;
  metaDescription: string;
  videoUrl: string;
  sourceUrl: string;
  images: string[];
  options: OptionDraft[];
  variants: VariantDraft[];
}

function validateProductValues(v: ProductFormValues, targetStatus: 'draft' | 'active'): string | null {
  if (!v.title.trim()) return 'Product title is required.';
  if (!v.slug.trim()) return 'URL slug is required.';
  const numericPrice = Number(v.price);
  if (!Number.isFinite(numericPrice) || numericPrice < 0) return 'Enter a valid retail price.';
  if (v.costPrice.trim() !== '') {
    const numericCost = Number(v.costPrice);
    if (!Number.isFinite(numericCost) || numericCost < 0) {
      return 'Enter a valid cost price (0 or more).';
    }
  }
  if (targetStatus === 'active') {
    if (!v.shortDescription.trim()) return 'Add a short description before publishing.';
    if (linesToList(v.keyFeatures).length === 0) return 'Add at least one key benefit/feature.';
    if (!v.description.trim()) return 'Add a detailed description before publishing.';
  }
  if (v.salePrice.trim()) {
    const sp = Number(v.salePrice);
    if (!Number.isFinite(sp) || sp < 0) return 'Enter a valid discounted price.';
    if (sp >= numericPrice) return 'Discounted price must be lower than the retail price.';
  }
  if (v.videoUrl.trim() && !isValidVideoUrl(v.videoUrl)) {
    return 'Enter a valid video link (http/https), such as YouTube, Vimeo or a direct MP4 URL.';
  }
  if (v.sourceUrl.trim() && !isValidSourceUrl(v.sourceUrl)) {
    return 'Enter a valid source link (http/https), such as the original supplier or partner store product page.';
  }
  return null;
}

function buildProductSaveRequest(v: ProductFormValues, targetStatus: 'draft' | 'active') {
  // Variations are optional: incomplete drafts are left out so the product
  // can still be listed with its base price and stock.
  const variationPayload = getVariationSavePayload(v.options, v.variants);
  return {
    product: {
      title: v.title.trim(),
      slug: v.slug.trim(),
      brand: v.brand.trim(),
      sku: v.sku.trim(),
      category_id: v.categoryId || null,
      status: targetStatus,
      is_featured: targetStatus === 'active' && v.isFeatured,
      availability_status: v.availabilityStatus,
      condition: v.condition,
      is_international: v.isInternational,
      price: Number(v.price),
      sale_price: v.salePrice.trim() ? Number(v.salePrice) : null,
      stock_quantity: Math.max(0, Math.floor(Number(v.stock) || 0)),
      track_inventory: v.trackInventory,
      allow_backorders: v.allowBackorders,
      short_description: v.shortDescription.trim(),
      description: v.description.trim(),
      key_features: linesToList(v.keyFeatures),
      use_cases: linesToList(v.useCases),
      compatibility: linesToList(v.compatibility),
      package_contents: linesToList(v.packageContents),
      specifications: textToSpecs(v.specifications),
      warranty_info: v.warrantyInfo.trim(),
      delivery_info: v.deliveryInfo.trim(),
      supplier_note: v.supplierNote.trim(),
      tags: v.tags,
      meta_title: v.metaTitle.trim(),
      meta_description: v.metaDescription.trim(),
      video_url: v.videoUrl.trim() || null,
      source_url: v.sourceUrl.trim() || null,
      ...(variationPayload ?? {}),
    },
    images: v.images,
    costPrice: v.costPrice.trim() === '' ? null : Number(v.costPrice),
  };
}

interface ProductFormProps {
  productId?: string;
}

/** Unsaved new-product work is kept here so a page refresh never loses it. */
const DRAFT_KEY = 'bg_new_product_draft';
const productDraftKey = (productId: string) => `bg_draft_v1_product_${productId}`;

const BLANK_PRODUCT_VALUES: ProductFormValues = {
  title: '',
  slug: '',
  brand: '',
  sku: '',
  categoryId: '',
  status: 'draft',
  isFeatured: false,
  availabilityStatus: 'in_stock',
  condition: 'new',
  isInternational: false,
  price: '',
  costPrice: '',
  salePrice: '',
  stock: '0',
  trackInventory: true,
  allowBackorders: false,
  shortDescription: '',
  description: '',
  keyFeatures: '',
  useCases: '',
  compatibility: '',
  packageContents: '',
  specifications: '',
  warrantyInfo: '',
  deliveryInfo: '',
  supplierNote: '',
  tags: '',
  metaTitle: '',
  metaDescription: '',
  videoUrl: '',
  sourceUrl: '',
  images: [],
  options: [],
  variants: [],
};

const DRAFT_STRING_KEYS = [
  'title',
  'slug',
  'brand',
  'sku',
  'categoryId',
  'price',
  'costPrice',
  'salePrice',
  'stock',
  'shortDescription',
  'description',
  'keyFeatures',
  'useCases',
  'compatibility',
  'packageContents',
  'specifications',
  'warrantyInfo',
  'deliveryInfo',
  'supplierNote',
  'tags',
  'metaTitle',
  'metaDescription',
  'videoUrl',
  'sourceUrl',
] as const;

const DRAFT_BOOLEAN_KEYS = [
  'isFeatured',
  'isInternational',
  'trackInventory',
  'allowBackorders',
] as const;

/** Safely coerce a stored draft (any JSON shape) into partial form values. */
function normalizeProductDraft(raw: unknown): Partial<ProductFormValues> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const d = raw as Record<string, unknown>;
  const out: Partial<ProductFormValues> = {};
  for (const key of DRAFT_STRING_KEYS) {
    if (typeof d[key] === 'string') out[key] = d[key] as string;
  }
  for (const key of DRAFT_BOOLEAN_KEYS) {
    if (typeof d[key] === 'boolean') out[key] = d[key] as boolean;
  }
  if (d.status === 'draft' || d.status === 'active') out.status = d.status;
  if (
    d.availabilityStatus === 'in_stock' ||
    d.availabilityStatus === 'supplier_available' ||
    d.availabilityStatus === 'out_of_stock'
  ) {
    out.availabilityStatus = d.availabilityStatus;
  }
  if (d.condition === 'new' || d.condition === 'used' || d.condition === 'refurbished') {
    out.condition = d.condition;
  }
  if (Array.isArray(d.images)) {
    out.images = d.images.filter((item): item is string => typeof item === 'string');
  }
  if (Array.isArray(d.options)) {
    const options = normalizeOptionDrafts(d.options);
    if (options) out.options = options;
  }
  if (Array.isArray(d.variants)) {
    const variants = normalizeVariantDrafts(d.variants);
    if (variants) out.variants = variants;
  }
  return Object.keys(out).length > 0 ? out : null;
}

async function patchProduct(
  productId: string,
  values: ProductFormValues,
  targetStatus: 'draft' | 'active'
): Promise<Response> {
  return fetch(`/api/admin/products/${productId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildProductSaveRequest(values, targetStatus)),
    keepalive: true,
  });
}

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
  const [condition, setCondition] = useState<ProductCondition>('new');
  const [isInternational, setIsInternational] = useState(false);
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
  const [videoUrl, setVideoUrl] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [options, setOptions] = useState<OptionDraft[]>([]);
  const [variants, setVariants] = useState<VariantDraft[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const categoryOptions = useMemo(() => flattenCategoryOptions(categories), [categories]);

  const selectedCategory = useMemo(
    () => categories.find((category) => category.id === categoryId) ?? null,
    [categories, categoryId]
  );

  const formValues = useMemo<ProductFormValues>(
    () => ({
      title,
      slug,
      brand,
      sku,
      categoryId,
      status,
      isFeatured,
      availabilityStatus,
      condition,
      isInternational,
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
      videoUrl,
      sourceUrl,
      images,
      options,
      variants,
    }),
    [
      title,
      slug,
      brand,
      sku,
      categoryId,
      status,
      isFeatured,
      availabilityStatus,
      condition,
      isInternational,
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
      videoUrl,
      sourceUrl,
      images,
      options,
      variants,
    ]
  );

  const applyValues = useCallback((values: Partial<ProductFormValues>) => {
    if (values.title !== undefined) setTitle(values.title);
    if (values.slug !== undefined) setSlug(values.slug);
    if (values.brand !== undefined) setBrand(values.brand);
    if (values.sku !== undefined) setSku(values.sku);
    if (values.categoryId !== undefined) setCategoryId(values.categoryId);
    if (values.status !== undefined) setStatus(values.status);
    if (values.isFeatured !== undefined) setIsFeatured(values.isFeatured);
    if (values.status === 'draft') setIsFeatured(false);
    if (values.availabilityStatus !== undefined) setAvailabilityStatus(values.availabilityStatus);
    if (values.condition !== undefined) setCondition(values.condition);
    if (values.isInternational !== undefined) setIsInternational(values.isInternational);
    if (values.price !== undefined) setPrice(values.price);
    if (values.costPrice !== undefined) setCostPrice(values.costPrice);
    if (values.salePrice !== undefined) setSalePrice(values.salePrice);
    if (values.stock !== undefined) setStock(values.stock);
    if (values.trackInventory !== undefined) setTrackInventory(values.trackInventory);
    if (values.allowBackorders !== undefined) setAllowBackorders(values.allowBackorders);
    if (values.shortDescription !== undefined) setShortDescription(values.shortDescription);
    if (values.description !== undefined) setDescription(values.description);
    if (values.keyFeatures !== undefined) setKeyFeatures(values.keyFeatures);
    if (values.useCases !== undefined) setUseCases(values.useCases);
    if (values.compatibility !== undefined) setCompatibility(values.compatibility);
    if (values.packageContents !== undefined) setPackageContents(values.packageContents);
    if (values.specifications !== undefined) setSpecifications(values.specifications);
    if (values.warrantyInfo !== undefined) setWarrantyInfo(values.warrantyInfo);
    if (values.deliveryInfo !== undefined) setDeliveryInfo(values.deliveryInfo);
    if (values.supplierNote !== undefined) setSupplierNote(values.supplierNote);
    if (values.tags !== undefined) setTags(values.tags);
    if (values.metaTitle !== undefined) setMetaTitle(values.metaTitle);
    if (values.metaDescription !== undefined) setMetaDescription(values.metaDescription);
    if (values.videoUrl !== undefined) setVideoUrl(values.videoUrl);
    if (values.sourceUrl !== undefined) setSourceUrl(values.sourceUrl);
    if (values.images !== undefined) setImages(values.images);
    if (values.options !== undefined) setOptions(values.options);
    if (values.variants !== undefined) setVariants(values.variants);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    let active = true;
    const supabase = createClient();

    const load = async () => {
      const { data: catData } = await supabase
        .from('categories')
        .select('*')
        .order('sort_order', { ascending: true });
      if (active && catData) setCategories(catData as Category[]);

      if (productId) {
        const { data: product, error } = await supabase
          .from('products')
          .select(
            '*, images:product_images(*), options:product_options(*, values:product_option_values(*)), variants:product_variants(*)'
          )
          .eq('id', productId)
          .maybeSingle();
        if (!active) return;
        if (error || !product) {
          showToast('Product could not be loaded', 'error');
          setLoading(false);
          return;
        }
        const p = product as Product;
        let costValue = '';
        {
          const { data: costRow } = await supabase
            .from('product_costs')
            .select('cost_price')
            .eq('product_id', productId)
            .maybeSingle();
          if (!active) return;
          costValue =
            costRow && costRow.cost_price !== null && costRow.cost_price !== undefined
              ? String(costRow.cost_price)
              : '';
        }
        const loaded: ProductFormValues = {
          title: p.title || '',
          slug: p.slug || '',
          brand: p.brand || '',
          sku: p.sku || '',
          categoryId: p.category_id || '',
          status: (p.status as 'draft' | 'active') === 'active' ? 'active' : 'draft',
          isFeatured: Boolean(p.is_featured),
          availabilityStatus: (p.availability_status as AvailabilityStatus) || 'in_stock',
          condition: (p.condition as ProductCondition) || 'new',
          isInternational: Boolean(p.is_international),
          price: String(p.price ?? ''),
          costPrice: costValue,
          salePrice: p.sale_price !== null && p.sale_price !== undefined ? String(p.sale_price) : '',
          stock: String(p.stock_quantity ?? 0),
          trackInventory: p.track_inventory !== false,
          allowBackorders: Boolean(p.allow_backorders),
          shortDescription: p.short_description || '',
          description: p.description || '',
          keyFeatures: listToLines(p.key_features),
          useCases: listToLines(p.use_cases),
          compatibility: listToLines(p.compatibility),
          packageContents: listToLines(p.package_contents),
          specifications: specsToText(p.specifications),
          warrantyInfo: p.warranty_info || '',
          deliveryInfo: p.delivery_info || '',
          supplierNote: p.supplier_note || '',
          tags: (p.tags ?? []).join(', '),
          metaTitle: p.meta_title || '',
          metaDescription: p.meta_description || '',
          videoUrl: (p as { video_url?: string | null }).video_url || '',
          sourceUrl: p.source_url || '',
          images: [...(p.images ?? [])]
            .sort((a, b) => a.sort_order - b.sort_order)
            .map((img) => img.image_url),
          options: [],
          variants: [],
        };
        const loadedOptions: OptionDraft[] = [...((p.options ?? []) as ProductOption[])]
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((option) => ({
            id: option.id,
            name: option.name,
            is_active: option.is_active !== false,
            values: [...(option.values ?? [])]
              .sort((a, b) => a.sort_order - b.sort_order)
              .map((value) => ({
                id: value.id,
                value: value.value,
                color_hex: value.color_hex || '',
              })),
          }));
        const loadedVariantsInput: VariantDraft[] = [
          ...((p.variants ?? []) as ProductVariant[]),
        ]
          .sort(
            (a, b) =>
              new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime()
          )
          .map((variant) => ({
            id: variant.id,
            sku: variant.sku || '',
            price:
              variant.price !== null && variant.price !== undefined ? String(variant.price) : '',
            stock:
              variant.stock_quantity !== null && variant.stock_quantity !== undefined
                ? String(variant.stock_quantity)
                : '',
            option_values: Array.isArray(variant.option_values) ? variant.option_values : [],
          }));
        const loadedVariants = reconcileVariantDrafts(loadedOptions, loadedVariantsInput);
        const loadedWithVariations: ProductFormValues = {
          ...loaded,
          options: loadedOptions,
          variants: loadedVariants,
        };
        // Unsaved local edits (from a refresh or accidental navigation) win
        // over the server copy and are autosaved once the form is visible.
        const draft = normalizeProductDraft(
          readDraft<Partial<ProductFormValues>>(productDraftKey(productId))
        );
        if (draft) {
          const merged: ProductFormValues = { ...loadedWithVariations, ...draft };
          const mergedOptions = merged.options ?? [];
          applyValues({
            ...merged,
            options: mergedOptions,
            variants: reconcileVariantDrafts(mergedOptions, merged.variants ?? []),
          });
        } else {
          applyValues(loadedWithVariations);
        }
      } else {
        // New-product drafts only exist on this device until first save.
        const draft = normalizeProductDraft(readDraft<Partial<ProductFormValues>>(DRAFT_KEY));
        if (draft) {
          const draftOptions = draft.options ?? [];
          applyValues({
            ...draft,
            options: draftOptions,
            variants: reconcileVariantDrafts(draftOptions, draft.variants ?? []),
          });
        }
      }
      if (active) setLoading(false);
    };

    void load();
    return () => {
      active = false;
    };
  }, [applyValues, productId, showToast]);

  // New products: mirror every change to a local draft synchronously (no delay,
  // so an immediate refresh still restores what was just typed); nothing is
  // written to the storefront database until the admin explicitly saves or
  // publishes.
  useEffect(() => {
    if (isEdit || loading) return;
    if (JSON.stringify(formValues) === JSON.stringify(BLANK_PRODUCT_VALUES)) {
      clearDraft(DRAFT_KEY);
    } else {
      writeDraft(DRAFT_KEY, formValues);
    }
  }, [formValues, isEdit, loading]);

  // Existing products: autosave server-side (debounced) once the form is valid.
  const auto = useAutoSave<ProductFormValues>({
    storageKey: productId ? productDraftKey(productId) : 'bg_draft_v1_product',
    value: formValues,
    enabled: isEdit && !loading && Boolean(productId),
    validate: (values) => validateProductValues(values, values.status),
    save: async (values) => {
      if (!productId) return;
      const res = await patchProduct(productId, values, values.status);
      const data = (await res.json().catch(() => null)) as
        | { ok?: boolean; error?: string }
        | null;
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || 'Could not autosave product changes.');
      }
    },
  });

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

  const validate = (targetStatus: 'draft' | 'active'): string | null =>
    validateProductValues(formValues, targetStatus);

  const handleSave = async (targetStatus: 'draft' | 'active') => {
    const validationError = validate(targetStatus);
    if (validationError) {
      showToast(validationError, 'error');
      return;
    }
    const skippedVariations = hasSkippedVariationDrafts(formValues.options, formValues.variants);
    if (!isSupabaseConfigured()) {
      showToast('Supabase is not configured.', 'error');
      return;
    }
    setSaving(true);
    try {
      if (isEdit) {
        // A manual Save always wins: cancel any pending debounce, wait for an
        // in-flight autosave to finish, and cancel anything it queued.
        auto.cancelPending();
        await auto.waitForIdle();
        auto.cancelPending();
      }

      const res = await fetch(
        isEdit ? `/api/admin/products/${productId}` : '/api/admin/products',
        {
          method: isEdit ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(buildProductSaveRequest(formValues, targetStatus)),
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

      clearDraft(isEdit && productId ? productDraftKey(productId) : DRAFT_KEY);
      if (isEdit) auto.markSaved();

      const baseMessage =
        targetStatus === 'active'
          ? isEdit
            ? 'Product updated and published'
            : 'Product published to storefront'
          : 'Saved as draft';
      showToast(
        skippedVariations
          ? `${baseMessage}. Incomplete variation options were skipped — finish them and save again to add variations.`
          : baseMessage,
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
        <div className="flex flex-col items-start gap-1.5 sm:items-end">
          <div className="flex items-center gap-2.5">
            <Button type="button" variant="outline" isLoading={saving} onClick={() => handleSave('draft')}>
              Save Draft
            </Button>
            <Button type="button" variant="primary" isLoading={saving} onClick={() => handleSave('active')}>
              <Save className="w-4 h-4" />
              {status === 'active' && isEdit ? 'Save & Keep Published' : 'Publish Product'}
            </Button>
          </div>
          {isEdit ? (
            <AutoSaveStatus
              status={auto.status}
              error={auto.error}
              onRetry={() => void auto.saveNow()}
            />
          ) : (
            <span className="text-[12px] font-medium text-text-secondary">
              Draft kept on this device until you publish
            </span>
          )}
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
            {categoryOptions.map(({ category: option, depth }) => (
              <option key={option.id} value={option.id}>
                {'\u00A0\u00A0'.repeat(depth)}
                {depth > 0 ? `— ${option.name}` : option.name}
              </option>
            ))}
          </select>
          {categories.length === 0 && (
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
            <label htmlFor="product-condition" className="block text-[13px] font-medium text-text-primary mb-1.5">
              Product Condition
            </label>
            <select
              id="product-condition"
              value={condition}
              onChange={(e) => setCondition(e.target.value as ProductCondition)}
              className="w-full h-11 px-3 rounded-xl border border-border-subtle bg-white text-[14px] text-text-primary focus:outline-none focus:border-royal_purple"
            >
              <option value="new">Brand New</option>
              <option value="used">Used (Pre-owned)</option>
              <option value="refurbished">Refurbished</option>
            </select>
          </div>
          <label className="flex items-start gap-3 p-3.5 rounded-xl border border-sky-200 bg-sky-50/60 cursor-pointer">
            <input
              type="checkbox"
              checked={isInternational}
              onChange={(e) => setIsInternational(e.target.checked)}
              className="mt-0.5 accent-sky-700"
            />
            <div>
              <span className="block text-[13px] font-semibold text-text-primary">
                Global / International (7–14 working days)
              </span>
              <span className="block text-[11.5px] text-text-secondary">
                Dropshipped from Blazing Gadgets Hub's international warehouse.
              </span>
            </div>
          </label>
        </div>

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
              onChange={(e) => {
                const nextStatus = e.target.value as 'draft' | 'active';
                setStatus(nextStatus);
                if (nextStatus !== 'active') setIsFeatured(false);
              }}
              className="w-full h-11 px-3 rounded-xl border border-border-subtle bg-white text-[14px] text-text-primary focus:outline-none focus:border-royal_purple"
            >
              <option value="draft">Draft — hidden from storefront</option>
              <option value="active">Active — visible on storefront</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className={`flex items-start gap-2.5 p-3.5 rounded-xl border border-border-subtle bg-background-lavender ${status === 'active' ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'}`}>
            <input
              type="checkbox"
              checked={isFeatured && status === 'active'}
              disabled={status !== 'active'}
              onChange={(e) => setIsFeatured(e.target.checked)}
              className="mt-0.5 accent-[#5B2E91]"
            />
            <span>
              <span className="block text-[13px] font-semibold text-text-primary">Featured</span>
              <span className="block text-[11px] text-text-secondary">
                {status === 'active'
                  ? 'Show in homepage featured sections'
                  : 'Publish first to mark it Featured'}
              </span>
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
        <ProductVariationsEditor
          options={options}
          variants={variants}
          onChange={({ options: nextOptions, variants: nextVariants }) => {
            setOptions(nextOptions);
            setVariants(nextVariants);
          }}
          categorySlug={selectedCategory?.slug}
          categoryName={selectedCategory?.name}
          basePrice={price}
          productStock={stock}
        />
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

        <div className="pt-4 border-t border-border-subtle space-y-2">
          <Input
            label="Walkthrough Video Link (Optional — YouTube, Vimeo, or MP4)"
            type="url"
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
          />
          <p className={helperClass}>
            Paste a YouTube, Vimeo, or direct MP4 video link. When set, it autoplays (muted) on
            the product page as a walkthrough.
          </p>
        </div>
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
        <div>
          <label htmlFor="pf-source-url" className="block text-[13px] font-medium text-text-primary mb-1.5">
            Source / Listing Link (optional)
          </label>
          <input
            id="pf-source-url"
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://example.com/product-page.html"
            className="w-full p-3 rounded-xl border border-border-subtle text-[13.5px] focus:outline-none focus:border-royal_purple"
          />
          <p className={`${helperClass} mt-1.5`}>
            Reference link to the original supplier or partner product page. Shown under
            Inventory for internal reference and included in CSV/Excel exports only.
          </p>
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