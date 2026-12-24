import { createAdminClient } from '@/lib/supabase/admin';
import { slugify } from '@/lib/utils';
import { normalizeVideoUrl } from '@/lib/video-url';
import type { AvailabilityStatus, ProductSpecification } from '@/types';

/**
 * Server-side product persistence for the admin panel.
 *
 * Runs with the service-role key via requireAdmin(), so saving never depends
 * on browser RLS policies or the signed-in admin's profile state.
 */

export interface ProductInput {
  title?: unknown;
  slug?: unknown;
  brand?: unknown;
  sku?: unknown;
  category_id?: unknown;
  status?: unknown;
  is_featured?: unknown;
  availability_status?: unknown;
  condition?: unknown;
  is_international?: unknown;
  price?: unknown;
  sale_price?: unknown;
  stock_quantity?: unknown;
  track_inventory?: unknown;
  allow_backorders?: unknown;
  short_description?: unknown;
  description?: unknown;
  key_features?: unknown;
  use_cases?: unknown;
  compatibility?: unknown;
  package_contents?: unknown;
  specifications?: unknown;
  warranty_info?: unknown;
  delivery_info?: unknown;
  supplier_note?: unknown;
  tags?: unknown;
  meta_title?: unknown;
  meta_description?: unknown;
  video_url?: unknown;
}

export interface SaveProductInput {
  product: ProductInput;
  images?: unknown;
  costPrice?: unknown;
}

function str(value: unknown, max = 5000): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

function strList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is string => typeof v === 'string')
    .map((v) => v.trim())
    .filter(Boolean)
    .slice(0, 50);
}

function specs(value: unknown): ProductSpecification[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (v): v is { label?: unknown; value?: unknown } =>
        typeof v === 'object' && v !== null && 'label' in v
    )
    .map((v) => ({
      label: String(v.label ?? '').trim(),
      value: String(v.value ?? '').trim(),
    }))
    .filter((s) => s.label.length > 0)
    .slice(0, 60);
}

export function imageUrlList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((v): v is string => typeof v === 'string')
    .map((v) => v.trim())
    .filter((v) => v.length > 0 && v.length <= 2048)
    .slice(0, 12);
}

export function validateProductInput(input: ProductInput): string | null {
  const title = str(input.title, 200);
  if (!title) return 'Product title is required.';

  if (input.is_featured === true && input.status !== 'active') {
    return 'Featured products must be published. Publish the product or uncheck Featured.';
  }

  const rawVideoUrl = typeof input.video_url === 'string' ? input.video_url.trim() : '';
  if (rawVideoUrl) {
    if (rawVideoUrl.length > 2048) {
      return 'Video link is too long. Use a link under 2,048 characters.';
    }
    try {
      normalizeVideoUrl(rawVideoUrl);
    } catch {
      return 'Enter a valid video link (http/https), such as YouTube, Vimeo or a direct MP4 URL.';
    }
  }

  const price = Number(input.price);
  if (!Number.isFinite(price) || price < 0) return 'Enter a valid retail price.';

  const saleRaw = input.sale_price;
  if (saleRaw !== null && saleRaw !== undefined && saleRaw !== '') {
    const sale = Number(saleRaw);
    if (!Number.isFinite(sale) || sale < 0) return 'Enter a valid discounted price.';
    if (sale >= price) return 'Discounted price must be lower than the retail price.';
  }

  if (input.status === 'active') {
    if (!str(input.short_description, 1000)) {
      return 'Add a short description before publishing.';
    }
    if (strList(input.key_features).length === 0) {
      return 'Add at least one key benefit/feature.';
    }
    if (!str(input.description, 50000)) {
      return 'Add a detailed description before publishing.';
    }
  }

  return null;
}

/** Ensures the slug is unique (products.slug is UNIQUE). Appends -2, -3, … */
export async function uniqueSlug(baseSlug: string, excludeId?: string): Promise<string> {
  const admin = createAdminClient();
  const base = (slugify(baseSlug) || 'product').slice(0, 80);
  let candidate = base;

  for (let attempt = 0; attempt < 40; attempt += 1) {
    const { data } = await admin
      .from('products')
      .select('id')
      .eq('slug', candidate)
      .limit(1)
      .maybeSingle();
    if (!data || (excludeId && data.id === excludeId)) return candidate;
    candidate = `${base}-${attempt + 2}`;
  }
  return `${base}-${Date.now()}`;
}

export function buildProductPayload(
  input: ProductInput,
  slug: string,
  status: 'draft' | 'active'
): Record<string, unknown> {
  const availability = ['in_stock', 'supplier_available', 'out_of_stock'].includes(
    String(input.availability_status)
  )
    ? (input.availability_status as AvailabilityStatus)
    : 'in_stock';

  const condition = ['new', 'used', 'refurbished'].includes(String(input.condition))
    ? (String(input.condition) as 'new' | 'used' | 'refurbished')
    : 'new';

  let videoUrl: string | null = null;
  if (typeof input.video_url === 'string' && input.video_url.trim()) {
    try {
      videoUrl = normalizeVideoUrl(input.video_url);
    } catch {
      videoUrl = null;
    }
  }

  return {
    title: str(input.title, 200),
    slug,
    brand: str(input.brand, 120),
    sku: str(input.sku, 120),
    category_id: typeof input.category_id === 'string' && input.category_id ? input.category_id : null,
    status,
    is_featured: status === 'active' && input.is_featured === true,
    availability_status: availability,
    condition,
    is_international: input.is_international === true,
    price: Number(input.price),
    sale_price:
      input.sale_price === null || input.sale_price === undefined || input.sale_price === ''
        ? null
        : Number(input.sale_price),
    stock_quantity: Math.max(0, Math.floor(Number(input.stock_quantity) || 0)),
    track_inventory: input.track_inventory !== false,
    allow_backorders: input.allow_backorders === true,
    short_description: str(input.short_description, 1000),
    description: str(input.description, 50000),
    key_features: strList(input.key_features),
    use_cases: strList(input.use_cases),
    compatibility: strList(input.compatibility),
    package_contents: strList(input.package_contents),
    specifications: specs(input.specifications),
    warranty_info: str(input.warranty_info, 2000),
    delivery_info: str(input.delivery_info, 2000),
    supplier_note: str(input.supplier_note, 2000),
    tags: strList(input.tags),
    meta_title: str(input.meta_title, 200),
    meta_description: str(input.meta_description, 500),
    video_url: videoUrl,
    updated_at: new Date().toISOString(),
  };
}

/** Replaces the product's image rows with the supplied URL list, in order. */
export async function syncProductImages(productId: string, urls: string[]): Promise<string | null> {
  const admin = createAdminClient();
  const { error: deleteError } = await admin
    .from('product_images')
    .delete()
    .eq('product_id', productId);
  if (deleteError) return deleteError.message;

  if (urls.length === 0) return null;

  const { error: insertError } = await admin.from('product_images').insert(
    urls.map((url, idx) => ({
      product_id: productId,
      image_url: url,
      sort_order: idx,
    }))
  );
  return insertError ? insertError.message : null;
}

/** Cost price lives in an admin-only table; null removes the row. */
export async function syncProductCost(
  productId: string,
  costPrice: number | null
): Promise<string | null> {
  const admin = createAdminClient();
  if (costPrice === null) {
    const { error } = await admin.from('product_costs').delete().eq('product_id', productId);
    return error ? error.message : null;
  }
  const { error } = await admin.from('product_costs').upsert(
    {
      product_id: productId,
      cost_price: costPrice,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'product_id' }
  );
  return error ? error.message : null;
}

export type CostPriceResult = { ok: true; value: number | null } | { ok: false; error: string };

export function parseCostPrice(value: unknown): CostPriceResult {
  if (value === null || value === undefined || value === '') {
    return { ok: true, value: null };
  }
  const cost = Number(value);
  if (!Number.isFinite(cost) || cost < 0) {
    return { ok: false, error: 'Enter a valid cost price (0 or more).' };
  }
  return { ok: true, value: cost };
}
