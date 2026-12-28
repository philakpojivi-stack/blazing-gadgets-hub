import { createAdminClient } from '@/lib/supabase/admin';
import { slugify } from '@/lib/utils';
import { normalizeVideoUrl } from '@/lib/video-url';
import { normalizeSourceUrl } from '@/lib/source-links';
import { normalizeKey, parseVariationsInput, variantKeyFromPairs } from '@/lib/product-variations';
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
  source_url?: unknown;
  options?: unknown;
  variants?: unknown;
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

  const rawSourceUrl = typeof input.source_url === 'string' ? input.source_url.trim() : '';
  if (rawSourceUrl) {
    if (rawSourceUrl.length > 2048) {
      return 'Source link is too long. Use a link under 2,048 characters.';
    }
    try {
      normalizeSourceUrl(rawSourceUrl);
    } catch {
      return 'Enter a valid source link (http/https), such as the original supplier or partner store product page.';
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

  let sourceUrl: string | null = null;
  if (typeof input.source_url === 'string' && input.source_url.trim()) {
    try {
      sourceUrl = normalizeSourceUrl(input.source_url);
    } catch {
      sourceUrl = null;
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
    source_url: sourceUrl,
    updated_at: new Date().toISOString(),
  };
}

interface ExistingOptionRow {
  id: string;
  name: string;
  sort_order: number;
  is_active: boolean | null;
  values: { id: string; value: string; color_hex: string | null; sort_order: number }[];
}

interface ExistingVariantRow {
  id: string;
  sku: string | null;
  price: number | null;
  stock_quantity: number | null;
  option_values: { option_name: string; value: string }[];
}

function variationSyncError(action: string, error: { message?: string } | null): string | null {
  return error ? `${action}: ${error.message || 'unknown database error'}` : null;
}

/**
 * Replaces a product's options, values and variants with the supplied lists,
 * preserving existing row ids (stable identity) wherever possible. Variants
 * and option values referenced by carts keep their ids across autosaves.
 */
export async function syncProductVariations(
  productId: string,
  rawOptions: unknown,
  rawVariants: unknown
): Promise<string | null> {
  const parsed = parseVariationsInput(rawOptions, rawVariants);
  if (!parsed.ok) return parsed.error;
  const { options: nextOptions, variants: nextVariants } = parsed.value;

  const admin = createAdminClient();

  const [{ data: existingOptionRows, error: optionsReadError }, { data: existingVariantRows, error: variantsReadError }] =
    await Promise.all([
      admin
        .from('product_options')
        .select(
          'id, name, sort_order, is_active, values:product_option_values(id, value, color_hex, sort_order)'
        )
        .eq('product_id', productId),
      admin
        .from('product_variants')
        .select('id, sku, price, stock_quantity, option_values')
        .eq('product_id', productId),
    ]);
  if (optionsReadError) return variationSyncError('Could not load options', optionsReadError);
  if (variantsReadError) return variationSyncError('Could not load variations', variantsReadError);

  const existingOptions = (existingOptionRows ?? []) as unknown as ExistingOptionRow[];
  const existingVariants = (existingVariantRows ?? []) as unknown as ExistingVariantRow[];

  const unusedOptions = [...existingOptions];
  const usedOptionIds = new Set<string>();

  for (const option of nextOptions) {
    let existingOption: ExistingOptionRow | undefined;

    if (option.id) {
      const idx = unusedOptions.findIndex((row) => row.id === option.id);
      if (idx >= 0) existingOption = unusedOptions.splice(idx, 1)[0];
    }
    if (!existingOption) {
      const optionKey = normalizeKey(option.name);
      const idx = unusedOptions.findIndex((row) => normalizeKey(row.name) === optionKey);
      if (idx >= 0) existingOption = unusedOptions.splice(idx, 1)[0];
    }

    let optionId: string;
    if (existingOption) {
      optionId = existingOption.id;
      const { error } = await admin
        .from('product_options')
        .update({
          name: option.name,
          sort_order: option.sort_order,
          is_active: option.is_active,
        })
        .eq('id', optionId);
      if (error) return variationSyncError('Could not update option', error);
    } else {
      const { data: inserted, error } = await admin
        .from('product_options')
        .insert({
          product_id: productId,
          name: option.name,
          sort_order: option.sort_order,
          is_active: option.is_active,
        })
        .select('id')
        .single();
      if (error || !inserted) {
        return variationSyncError('Could not create option', error);
      }
      optionId = inserted.id as string;
    }
    usedOptionIds.add(optionId);

    const existingValues = [...(existingOption?.values ?? [])].sort(
      (a, b) => a.sort_order - b.sort_order
    );
    const unusedValues = [...existingValues];
    const usedValueIds = new Set<string>();

    for (const value of option.values) {
      let existingValue: ExistingOptionRow['values'][number] | undefined;
      if (value.id) {
        const idx = unusedValues.findIndex((row) => row.id === value.id);
        if (idx >= 0) existingValue = unusedValues.splice(idx, 1)[0];
      }
      if (!existingValue) {
        const valueKey = normalizeKey(value.value);
        const idx = unusedValues.findIndex((row) => normalizeKey(row.value) === valueKey);
        if (idx >= 0) existingValue = unusedValues.splice(idx, 1)[0];
      }

      if (existingValue) {
        const { error } = await admin
          .from('product_option_values')
          .update({
            value: value.value,
            color_hex: value.color_hex,
            sort_order: value.sort_order,
          })
          .eq('id', existingValue.id);
        if (error) return variationSyncError('Could not update option value', error);
        usedValueIds.add(existingValue.id);
      } else {
        const { data: inserted, error } = await admin
          .from('product_option_values')
          .insert({
            option_id: optionId,
            value: value.value,
            color_hex: value.color_hex,
            sort_order: value.sort_order,
          })
          .select('id')
          .single();
        if (error || !inserted) {
          return variationSyncError('Could not create option value', error);
        }
        usedValueIds.add(inserted.id as string);
      }
    }

    const staleValueIds = existingValues
      .map((row) => row.id)
      .filter((id) => !usedValueIds.has(id));
    if (staleValueIds.length > 0) {
      const { error } = await admin
        .from('product_option_values')
        .delete()
        .in('id', staleValueIds);
      if (error) return variationSyncError('Could not remove option value', error);
    }
  }

  const staleOptionIds = existingOptions
    .map((row) => row.id)
    .filter((id) => !usedOptionIds.has(id));
  if (staleOptionIds.length > 0) {
    const { error } = await admin.from('product_options').delete().in('id', staleOptionIds);
    if (error) return variationSyncError('Could not remove option', error);
  }

  const unusedVariants = [...existingVariants];
  const usedVariantIds = new Set<string>();

  for (const variant of nextVariants) {
    let existingVariant: ExistingVariantRow | undefined;
    if (variant.id) {
      const idx = unusedVariants.findIndex((row) => row.id === variant.id);
      if (idx >= 0) existingVariant = unusedVariants.splice(idx, 1)[0];
    }
    if (!existingVariant) {
      const comboKey = variantKeyFromPairs(variant.option_values);
      const idx = unusedVariants.findIndex(
        (row) =>
          Array.isArray(row.option_values) &&
          variantKeyFromPairs(row.option_values) === comboKey
      );
      if (idx >= 0) existingVariant = unusedVariants.splice(idx, 1)[0];
    }

    const payload = {
      sku: variant.sku,
      price: variant.price,
      stock_quantity: variant.stock_quantity,
      option_values: variant.option_values,
    };

    if (existingVariant) {
      const { error } = await admin
        .from('product_variants')
        .update(payload)
        .eq('id', existingVariant.id);
      if (error) return variationSyncError('Could not update variation', error);
      usedVariantIds.add(existingVariant.id);
    } else {
      const { data: inserted, error } = await admin
        .from('product_variants')
        .insert({ product_id: productId, ...payload })
        .select('id')
        .single();
      if (error || !inserted) {
        return variationSyncError('Could not create variation', error);
      }
      usedVariantIds.add(inserted.id as string);
    }
  }

  const staleVariantIds = existingVariants
    .map((row) => row.id)
    .filter((id) => !usedVariantIds.has(id));
  if (staleVariantIds.length > 0) {
    const { error } = await admin
      .from('product_variants')
      .delete()
      .in('id', staleVariantIds);
    if (error) return variationSyncError('Could not remove variation', error);
  }

  return null;
}

export function variationsTouched(input: ProductInput): boolean {
  return input.options !== undefined || input.variants !== undefined;
}

export function validateVariationsPayload(
  options: unknown,
  variants: unknown
): string | null {
  const parsed = parseVariationsInput(options ?? [], variants ?? []);
  return parsed.ok ? null : parsed.error;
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
