import type { Product, ProductOption, ProductVariant } from '@/types';
import { getAvailabilityInfo, getEffectivePrice } from '@/lib/utils';

/**
 * Shared product-variation helpers used by admin, storefront and the server
 * checkout/quote pipeline. Keep this file free of server-only imports.
 */

export const MAX_OPTION_GROUPS = 8;
export const MAX_VALUES_PER_OPTION = 30;
export const MAX_VARIANTS = 200;

/** Draft shapes stored in ProductForm state and localStorage drafts. */
export interface OptionValueDraft {
  id?: string;
  value: string;
  color_hex: string;
}

export interface OptionDraft {
  id?: string;
  name: string;
  /** Omitted/true means active; false keeps the option saved but hidden from shoppers. */
  is_active?: boolean;
  values: OptionValueDraft[];
}

export interface VariantDraft {
  id?: string;
  sku: string;
  price: string;
  stock: string;
  option_values: { option_name: string; value: string }[];
}

export interface ParsedOptionValueInput {
  id?: string;
  value: string;
  color_hex: string | null;
  sort_order: number;
}

export interface ParsedOptionInput {
  id?: string;
  name: string;
  sort_order: number;
  is_active: boolean;
  values: ParsedOptionValueInput[];
}

export interface ParsedVariantInput {
  id?: string;
  sku: string | null;
  price: number | null;
  stock_quantity: number | null;
  option_values: { option_name: string; value: string }[];
}

export interface ParsedVariations {
  options: ParsedOptionInput[];
  variants: ParsedVariantInput[];
}

export type ParseVariationsResult =
  | { ok: true; value: ParsedVariations }
  | { ok: false; error: string };

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function optionalUuid(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return UUID_RE.test(trimmed) ? trimmed : undefined;
}

function trimmedString(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

export function normalizeKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function parseHexColor(
  value: unknown
): { ok: true; value: string | null } | { ok: false } {
  if (value === null || value === undefined) return { ok: true, value: null };
  if (typeof value !== 'string') return { ok: false };
  const trimmed = value.trim();
  if (!trimmed) return { ok: true, value: null };
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(trimmed);
  if (!match) return { ok: false };
  let hex = match[1].toLowerCase();
  if (hex.length === 3) {
    hex = hex
      .split('')
      .map((char) => `${char}${char}`)
      .join('');
  }
  return { ok: true, value: `#${hex}` };
}

export function hexColorOrNull(value: unknown): string | null {
  const parsed = parseHexColor(value);
  return parsed.ok ? parsed.value : null;
}

const NAMED_COLORS: Record<string, string> = {
  black: '#111827',
  white: '#F9FAFB',
  silver: '#C0C4CC',
  grey: '#6B7280',
  gray: '#6B7280',
  'space grey': '#6B7280',
  'space gray': '#6B7280',
  charcoal: '#374151',
  midnight: '#0F172A',
  blue: '#2563EB',
  navy: '#1E3A8A',
  'sky blue': '#0EA5E9',
  green: '#16A34A',
  'light green': '#86EFAC',
  'light violet': '#C4B5FD',
  violet: '#8B5CF6',
  purple: '#7C3AED',
  lavender: '#C4B5FD',
  red: '#DC2626',
  pink: '#EC4899',
  'sunset pink': '#F472B6',
  gold: '#D4AF37',
  champagne: '#F7E7CE',
  yellow: '#EAB308',
  orange: '#F97316',
  coral: '#FB7185',
  brown: '#92400E',
  beige: '#E7D8C9',
  titanium: '#9CA3AF',
};

export function swatchHexForValue(value: string, colorHex?: string | null): string | null {
  const explicit = hexColorOrNull(colorHex);
  if (explicit) return explicit;
  return NAMED_COLORS[normalizeKey(value)] ?? null;
}

export function isColorOptionName(name: string): boolean {
  return /colou?r/i.test(name);
}

export function variantKeyFromPairs(
  pairs: { option_name: string; value: string }[]
): string {
  return pairs
    .map((pair) => `${normalizeKey(pair.option_name)}=${normalizeKey(pair.value)}`)
    .sort()
    .join('|');
}

function parseNullablePrice(
  raw: unknown
): { ok: true; value: number | null } | { ok: false } {
  if (raw === null || raw === undefined) return { ok: true, value: null };
  if (typeof raw === 'string' && raw.trim() === '') return { ok: true, value: null };
  const numeric = Number(raw);
  if (!Number.isFinite(numeric) || numeric < 0) return { ok: false };
  return { ok: true, value: Number(numeric.toFixed(2)) };
}

function parseNullableStock(
  raw: unknown
): { ok: true; value: number | null } | { ok: false } {
  if (raw === null || raw === undefined) return { ok: true, value: null };
  if (typeof raw === 'string' && raw.trim() === '') return { ok: true, value: null };
  const numeric = Number(raw);
  if (!Number.isFinite(numeric) || numeric < 0 || !Number.isInteger(numeric)) {
    return { ok: false };
  }
  return { ok: true, value: numeric };
}

/**
 * Validates and normalises options/variants coming from the admin API.
 * `null` variant price inherits the product effective price; `null` variant
 * stock inherits the product's shared stock pool.
 */
export function parseVariationsInput(
  rawOptions: unknown,
  rawVariants: unknown
): ParseVariationsResult {
  if (rawOptions !== undefined && rawOptions !== null && !Array.isArray(rawOptions)) {
    return { ok: false, error: 'Invalid product options payload.' };
  }
  if (rawVariants !== undefined && rawVariants !== null && !Array.isArray(rawVariants)) {
    return { ok: false, error: 'Invalid product variants payload.' };
  }

  const optionRows = Array.isArray(rawOptions) ? rawOptions : [];
  const variantRows = Array.isArray(rawVariants) ? rawVariants : [];

  if (optionRows.length > MAX_OPTION_GROUPS) {
    return {
      ok: false,
      error: `A product can have at most ${MAX_OPTION_GROUPS} option groups.`,
    };
  }

  const options: ParsedOptionInput[] = [];
  const optionLookup = new Map<string, { name: string; values: Map<string, string> }>();

  for (let index = 0; index < optionRows.length; index += 1) {
    const rawOption = optionRows[index];
    if (!rawOption || typeof rawOption !== 'object' || Array.isArray(rawOption)) {
      return { ok: false, error: 'Each product option must be a valid group.' };
    }
    const record = rawOption as Record<string, unknown>;
    const name = trimmedString(record.name, 60);
    if (!name) {
      return { ok: false, error: 'Option names cannot be empty.' };
    }
    const optionKey = normalizeKey(name);
    if (optionLookup.has(optionKey)) {
      return { ok: false, error: `The "${name}" option is listed more than once.` };
    }
    if (!Array.isArray(record.values)) {
      return { ok: false, error: `Add at least one value for the "${name}" option.` };
    }
    if (record.values.length > MAX_VALUES_PER_OPTION) {
      return {
        ok: false,
        error: `The "${name}" option can have at most ${MAX_VALUES_PER_OPTION} values.`,
      };
    }
    if (record.values.length === 0) {
      return { ok: false, error: `Add at least one value for the "${name}" option.` };
    }

    const values: ParsedOptionValueInput[] = [];
    const valueLookup = new Map<string, string>();
    for (let valueIndex = 0; valueIndex < record.values.length; valueIndex += 1) {
      const rawValue = record.values[valueIndex];
      if (!rawValue || typeof rawValue !== 'object' || Array.isArray(rawValue)) {
        return { ok: false, error: `Enter a value for the "${name}" option.` };
      }
      const valueRecord = rawValue as Record<string, unknown>;
      const value = trimmedString(valueRecord.value, 80);
      if (!value) {
        return { ok: false, error: `Enter a value for every option in "${name}".` };
      }
      const valueKey = normalizeKey(value);
      if (valueLookup.has(valueKey)) {
        return {
          ok: false,
          error: `The value "${value}" is repeated in the "${name}" option.`,
        };
      }
      const hex = parseHexColor(valueRecord.color_hex);
      if (!hex.ok) {
        return {
          ok: false,
          error: `Enter a valid hex colour for "${value}" in "${name}" (for example #111827).`,
        };
      }
      valueLookup.set(valueKey, value);
      values.push({
        id: optionalUuid(valueRecord.id),
        value,
        color_hex: hex.value,
        sort_order: valueIndex,
      });
    }

    options.push({
      id: optionalUuid(record.id),
      name,
      sort_order: index,
      is_active: record.is_active !== false,
      values,
    });
    optionLookup.set(optionKey, { name, values: valueLookup });
  }

  if (variantRows.length > MAX_VARIANTS) {
    return {
      ok: false,
      error: `A product can have at most ${MAX_VARIANTS} variations. Reduce the number of option values.`,
    };
  }
  if (optionRows.length === 0 && variantRows.length > 0) {
    return {
      ok: false,
      error: 'Add at least one option group before adding variations.',
    };
  }
  if (optionRows.length > 0 && variantRows.length === 0) {
    return {
      ok: false,
      error: 'Add at least one variation combination for the selected options.',
    };
  }

  const variants: ParsedVariantInput[] = [];
  const seenCombinations = new Set<string>();

  for (const rawVariant of variantRows) {
    if (!rawVariant || typeof rawVariant !== 'object' || Array.isArray(rawVariant)) {
      return { ok: false, error: 'Each variation must be a valid record.' };
    }
    const record = rawVariant as Record<string, unknown>;
    if (!Array.isArray(record.option_values)) {
      return { ok: false, error: 'Each variation must include its option values.' };
    }

    const canonicalValues = new Map<string, { option_name: string; value: string }>();
    for (const rawPair of record.option_values) {
      if (!rawPair || typeof rawPair !== 'object' || Array.isArray(rawPair)) {
        return { ok: false, error: 'A variation has an invalid option value.' };
      }
      const pair = rawPair as Record<string, unknown>;
      const optionNameRaw = trimmedString(pair.option_name, 60);
      const valueRaw = trimmedString(pair.value, 80);
      if (!optionNameRaw || !valueRaw) {
        return { ok: false, error: 'A variation is missing its option name or value.' };
      }
      const optionEntry = optionLookup.get(normalizeKey(optionNameRaw));
      if (!optionEntry) {
        return {
          ok: false,
          error: `Variation option "${optionNameRaw}" is not one of the product options.`,
        };
      }
      const canonicalValue = optionEntry.values.get(normalizeKey(valueRaw));
      if (!canonicalValue) {
        return {
          ok: false,
          error: `"${valueRaw}" is not a valid value for the "${optionEntry.name}" option.`,
        };
      }
      const canonicalKey = normalizeKey(optionEntry.name);
      if (canonicalValues.has(canonicalKey)) {
        return {
          ok: false,
          error: `A variation lists the "${optionEntry.name}" option more than once.`,
        };
      }
      canonicalValues.set(canonicalKey, {
        option_name: optionEntry.name,
        value: canonicalValue,
      });
    }

    if (canonicalValues.size !== options.length) {
      return {
        ok: false,
        error: 'Every variation must include one value for each option group.',
      };
    }

    const orderedValues = options.map((option) => {
      const pair = canonicalValues.get(normalizeKey(option.name));
      if (!pair) {
        return { option_name: option.name, value: '' };
      }
      return pair;
    });
    const comboKey = variantKeyFromPairs(orderedValues);
    if (seenCombinations.has(comboKey)) {
      return {
        ok: false,
        error: 'The same option combination is listed more than once.',
      };
    }
    seenCombinations.add(comboKey);

    const price = parseNullablePrice(record.price);
    if (!price.ok) {
      return { ok: false, error: 'Enter a valid variation price (0 or more) or leave it blank.' };
    }
    const stock = parseNullableStock(record.stock_quantity);
    if (!stock.ok) {
      return {
        ok: false,
        error: 'Enter a whole-number variation stock (0 or more) or leave it blank to share product stock.',
      };
    }

    variants.push({
      id: optionalUuid(record.id),
      sku: trimmedString(record.sku, 120),
      price: price.value,
      stock_quantity: stock.value,
      option_values: orderedValues,
    });
  }

  return { ok: true, value: { options, variants } };
}

/** Converts the admin form draft into the PATCH/POST payload shape. */
export function variationDraftToPayload(
  options: OptionDraft[],
  variants: VariantDraft[]
): {
  options: Record<string, unknown>[];
  variants: Record<string, unknown>[];
} {
  return {
    options: options.map((option, index) => ({
      ...(option.id ? { id: option.id } : {}),
      name: option.name,
      sort_order: index,
      is_active: option.is_active !== false,
      values: option.values.map((value, valueIndex) => ({
        ...(value.id ? { id: value.id } : {}),
        value: value.value,
        color_hex: value.color_hex.trim() || null,
        sort_order: valueIndex,
      })),
    })),
    variants: variants.map((variant) => ({
      ...(variant.id ? { id: variant.id } : {}),
      sku: variant.sku.trim() || null,
      price: variant.price.trim() === '' ? null : variant.price.trim(),
      stock_quantity: variant.stock.trim() === '' ? null : variant.stock.trim(),
      option_values: variant.option_values.map((pair) => ({
        option_name: pair.option_name,
        value: pair.value,
      })),
    })),
  };
}

export function validateVariationDrafts(
  options: OptionDraft[],
  variants: VariantDraft[]
): string | null {
  const payload = variationDraftToPayload(options, variants);
  const parsed = parseVariationsInput(payload.options, payload.variants);
  return parsed.ok ? null : parsed.error;
}

interface VariationDraftSaveState {
  payload: ReturnType<typeof variationDraftToPayload> | null;
  skipped: boolean;
}

/**
 * Variations are optional. Empty drafts are sent as-is so an existing
 * product's variations can be cleared, while incomplete drafts are skipped
 * so the base product can still be saved or published (preserving any
 * previously saved variations when editing).
 */
function evaluateVariationDraftSave(
  options: OptionDraft[],
  variants: VariantDraft[]
): VariationDraftSaveState {
  const payload = variationDraftToPayload(options, variants);
  const blank = payload.options.length === 0 && payload.variants.length === 0;
  if (blank) return { payload, skipped: false };
  const parsed = parseVariationsInput(payload.options, payload.variants);
  return parsed.ok
    ? { payload, skipped: false }
    : { payload: null, skipped: true };
}

export function getVariationSavePayload(
  options: OptionDraft[],
  variants: VariantDraft[]
): ReturnType<typeof variationDraftToPayload> | null {
  return evaluateVariationDraftSave(options, variants).payload;
}

export function hasSkippedVariationDrafts(
  options: OptionDraft[],
  variants: VariantDraft[]
): boolean {
  return evaluateVariationDraftSave(options, variants).skipped;
}

function cartesianCombinations(
  options: { name: string; values: string[] }[]
): { option_name: string; value: string }[][] {
  if (options.length === 0) return [];
  let combinations: { option_name: string; value: string }[][] = [[]];
  for (const option of options) {
    const next: { option_name: string; value: string }[][] = [];
    for (const combination of combinations) {
      for (const value of option.values) {
        next.push([...combination, { option_name: option.name, value }]);
        if (next.length > MAX_VARIANTS) return next;
      }
    }
    combinations = next;
  }
  return combinations;
}

/**
 * Produces the full cartesian set of variations for the current option draft,
 * reusing existing variant ids/SKU/price/stock whenever the same combination
 * still exists. Stable ids keep cart lines attached across autosaves.
 */
export function reconcileVariantDrafts(
  options: OptionDraft[],
  existing: VariantDraft[]
): VariantDraft[] {
  const usableOptions = options
    .map((option) => ({
      name: option.name.trim(),
      values: option.values.map((value) => value.value.trim()).filter(Boolean),
    }))
    .filter((option) => option.name.length > 0 && option.values.length > 0);

  if (usableOptions.length === 0) return [];

  const combinations = cartesianCombinations(usableOptions);
  const existingByKey = new Map<string, VariantDraft>();
  for (const variant of existing) {
    if (!variant.option_values || variant.option_values.length === 0) continue;
    existingByKey.set(variantKeyFromPairs(variant.option_values), variant);
  }

  return combinations.map((optionValues) => {
    const key = variantKeyFromPairs(optionValues);
    const previous = existingByKey.get(key);
    if (previous) {
      return {
        ...previous,
        option_values: optionValues,
      };
    }
    return {
      id: undefined,
      sku: '',
      price: '',
      stock: '',
      option_values: optionValues,
    };
  });
}

export function normalizeOptionDrafts(raw: unknown): OptionDraft[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === 'object' && !Array.isArray(item)
    )
    .map((option) => ({
      id: typeof option.id === 'string' && option.id ? option.id : undefined,
      name: typeof option.name === 'string' ? option.name : '',
      is_active: option.is_active !== false,
      values: (Array.isArray(option.values) ? option.values : [])
        .filter(
          (item): item is Record<string, unknown> =>
            Boolean(item) && typeof item === 'object' && !Array.isArray(item)
        )
        .map((value) => ({
          id: typeof value.id === 'string' && value.id ? value.id : undefined,
          value: typeof value.value === 'string' ? value.value : '',
          color_hex:
            typeof value.color_hex === 'string' ? value.color_hex : '',
        })),
    }));
}

export function normalizeVariantDrafts(raw: unknown): VariantDraft[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const stringValue = (value: unknown): string => {
    if (typeof value === 'string') return value;
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
    return '';
  };
  return raw
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === 'object' && !Array.isArray(item)
    )
    .map((variant) => ({
      id: typeof variant.id === 'string' && variant.id ? variant.id : undefined,
      sku: stringValue(variant.sku),
      price: stringValue(variant.price),
      stock: stringValue(variant.stock),
      option_values: (Array.isArray(variant.option_values) ? variant.option_values : [])
        .filter(
          (pair): pair is Record<string, unknown> =>
            Boolean(pair) && typeof pair === 'object' && !Array.isArray(pair)
        )
        .map((pair) => ({
          option_name:
            typeof pair.option_name === 'string' ? pair.option_name : '',
          value: typeof pair.value === 'string' ? pair.value : '',
        }))
        .filter((pair) => pair.option_name && pair.value),
    }));
}

// ---------------------------------------------------------------------------
// Storefront helpers
// ---------------------------------------------------------------------------

export function getSelectableOptions(
  product: Pick<Product, 'options'>
): ProductOption[] {
  return [...(product.options ?? [])]
    .filter(
      (option) =>
        option.is_active !== false &&
        Array.isArray(option.values) &&
        option.values.length > 0
    )
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((option) => ({
      ...option,
      values: [...(option.values ?? [])].sort((a, b) => a.sort_order - b.sort_order),
    }));
}

export function getSelectableVariants(
  product: Pick<Product, 'variants'>
): ProductVariant[] {
  return (product.variants ?? []).filter(
    (variant) =>
      Array.isArray(variant.option_values) && variant.option_values.length > 0
  );
}

export function hasVariantChoices(
  product: Pick<Product, 'options' | 'variants'>
): boolean {
  return (
    getSelectableOptions(product).length > 0 &&
    getSelectableVariants(product).length > 0
  );
}

export function variantHasValue(
  variant: Pick<ProductVariant, 'option_values'>,
  optionName: string,
  value: string
): boolean {
  const nameKey = normalizeKey(optionName);
  const valueKey = normalizeKey(value);
  return (variant.option_values ?? []).some(
    (pair) =>
      normalizeKey(pair.option_name) === nameKey &&
      normalizeKey(pair.value) === valueKey
  );
}

export function variantMatchesSelections(
  variant: Pick<ProductVariant, 'option_values'>,
  selections: Record<string, string>
): boolean {
  const chosen = Object.entries(selections).filter(
    ([, value]) => typeof value === 'string' && value.trim() !== ''
  );
  if (chosen.length === 0) return false;
  return chosen.every(([name, value]) => variantHasValue(variant, name, value));
}

export function isSelectionComplete(
  options: ProductOption[],
  selections: Record<string, string>
): boolean {
  return options.every((option) => {
    const selected = selections[option.name];
    if (!selected) return false;
    return (option.values ?? []).some(
      (value) => normalizeKey(value.value) === normalizeKey(selected)
    );
  });
}

export function getInitialSelections(
  options: ProductOption[]
): Record<string, string> {
  const selections: Record<string, string> = {};
  for (const option of options) {
    const values = option.values ?? [];
    if (values.length === 1) {
      selections[option.name] = values[0].value;
    }
  }
  return selections;
}

export function findVariantForSelections(
  options: ProductOption[],
  variants: ProductVariant[],
  selections: Record<string, string>
): ProductVariant | null {
  if (options.length === 0 || !isSelectionComplete(options, selections)) return null;
  return (
    variants.find((variant) =>
      options.every((option) => {
        const chosen = selections[option.name];
        return Boolean(chosen) && variantHasValue(variant, option.name, chosen);
      })
    ) ?? null
  );
}

export function getVariantPrice(
  product: Pick<Product, 'price' | 'sale_price' | 'sale_start' | 'sale_end'>,
  variant: Pick<ProductVariant, 'price'> | null | undefined
): number {
  if (variant && variant.price !== null && variant.price !== undefined) {
    return Number(variant.price);
  }
  return getEffectivePrice(product);
}

export function getVariantStock(
  product: Pick<Product, 'stock_quantity'>,
  variant: Pick<ProductVariant, 'stock_quantity'> | null | undefined
): number {
  if (variant && variant.stock_quantity !== null && variant.stock_quantity !== undefined) {
    return Number(variant.stock_quantity);
  }
  return Number(product.stock_quantity ?? 0);
}

export function variantHasOwnStock(
  variant: Pick<ProductVariant, 'stock_quantity'>
): boolean {
  return variant.stock_quantity !== null && variant.stock_quantity !== undefined;
}

/**
 * Whether inventory rules apply to this variant: always when the product
 * tracks inventory, and also whenever the admin gave the variant its own
 * explicit stock count (leaving it blank shares the product stock pool).
 */
export function variantTracksStock(
  product: Pick<Product, 'track_inventory'>,
  variant: Pick<ProductVariant, 'stock_quantity'>
): boolean {
  return Boolean(product.track_inventory) || variantHasOwnStock(variant);
}

export function isVariantPurchasable(
  product: Pick<
    Product,
    'availability_status' | 'track_inventory' | 'stock_quantity' | 'allow_backorders'
  >,
  variant: Pick<ProductVariant, 'stock_quantity'>
): boolean {
  if (product.availability_status === 'out_of_stock') return false;
  if (product.availability_status === 'supplier_available') return true;
  if (!variantTracksStock(product, variant)) return true;
  return getVariantStock(product, variant) > 0 || Boolean(product.allow_backorders);
}

export function getVariantAvailabilityInfo(
  product: Pick<
    Product,
    'availability_status' | 'track_inventory' | 'stock_quantity' | 'allow_backorders'
  >,
  variant: Pick<ProductVariant, 'stock_quantity'> | null | undefined
) {
  const stockVariant = variant ?? { stock_quantity: null };
  return getAvailabilityInfo({
    availability_status: product.availability_status,
    track_inventory: variantTracksStock(product, stockVariant),
    stock_quantity: getVariantStock(product, variant),
    allow_backorders: product.allow_backorders,
  });
}

/** Whether selecting `value` for `optionName` can still lead to a variant. */
export function isOptionValueAvailable(
  product: Pick<
    Product,
    'availability_status' | 'track_inventory' | 'stock_quantity' | 'allow_backorders'
  >,
  options: ProductOption[],
  variants: ProductVariant[],
  selections: Record<string, string>,
  optionName: string,
  value: string
): boolean {
  const optionKey = normalizeKey(optionName);
  const otherOptions = options.filter((option) => normalizeKey(option.name) !== optionKey);
  const matchesOtherSelections = (variant: ProductVariant) =>
    otherOptions.every((option) => {
      const chosen = selections[option.name];
      return !chosen || variantHasValue(variant, option.name, chosen);
    });

  const matchingValue = variants.filter((variant) => variantHasValue(variant, optionName, value));
  if (
    matchingValue.some(
      (variant) => isVariantPurchasable(product, variant) && matchesOtherSelections(variant)
    )
  ) {
    return true;
  }

  // If the shopper's other selections are a dead end (no purchasable variant
  // at all), every value that exists on some purchasable variant stays
  // clickable so they can escape the invalid combination.
  const anyPurchasableWithOthers = variants.some(
    (variant) => isVariantPurchasable(product, variant) && matchesOtherSelections(variant)
  );
  if (!anyPurchasableWithOthers) {
    return matchingValue.some((variant) => isVariantPurchasable(product, variant));
  }
  return false;
}

export function formatVariantLabel(
  pairs: { option_name: string; value: string }[]
): string {
  return pairs.map((pair) => `${pair.option_name}: ${pair.value}`).join(' · ');
}

export function variantInfoFromVariant(
  variant: Pick<ProductVariant, 'option_values'> | null | undefined
): Record<string, string> | undefined {
  if (!variant || !variant.option_values?.length) return undefined;
  const info: Record<string, string> = {};
  for (const pair of variant.option_values) {
    info[pair.option_name] = pair.value;
  }
  return info;
}

export function variantLabelFromVariant(
  variant: Pick<ProductVariant, 'option_values'> | null | undefined
): string | undefined {
  if (!variant || !variant.option_values?.length) return undefined;
  return formatVariantLabel(variant.option_values);
}

// ---------------------------------------------------------------------------
// Category-based editable presets (quick-add starting points for admins)
// ---------------------------------------------------------------------------

export interface VariationOptionSuggestion {
  name: string;
  values: { value: string; color_hex?: string | null }[];
}

const COLOUR_SUGGESTION = (values: { value: string; color_hex: string }[]): VariationOptionSuggestion => ({
  name: 'Colour',
  values,
});

const CATEGORY_SUGGESTIONS: Record<string, VariationOptionSuggestion[]> = {
  laptops: [
    {
      name: 'Memory',
      values: [{ value: '8GB RAM' }, { value: '16GB RAM' }, { value: '32GB RAM' }],
    },
    {
      name: 'Storage',
      values: [{ value: '256GB SSD' }, { value: '512GB SSD' }, { value: '1TB SSD' }],
    },
    COLOUR_SUGGESTION([
      { value: 'Black', color_hex: '#111827' },
      { value: 'Silver', color_hex: '#C0C4CC' },
      { value: 'Star Black', color_hex: '#111827' },
    ]),
  ],
  smartphones: [
    COLOUR_SUGGESTION([
      { value: 'Black', color_hex: '#111827' },
      { value: 'Light Violet', color_hex: '#C4B5FD' },
      { value: 'Green', color_hex: '#16A34A' },
    ]),
    {
      name: 'Storage',
      values: [{ value: '128GB' }, { value: '256GB' }],
    },
    {
      name: 'Memory',
      values: [{ value: '4GB RAM' }, { value: '6GB RAM' }, { value: '8GB RAM' }],
    },
  ],
  'headphones-and-earbuds': [
    COLOUR_SUGGESTION([
      { value: 'Black', color_hex: '#111827' },
      { value: 'White', color_hex: '#F9FAFB' },
    ]),
  ],
  'smartwatches-and-wearables': [
    COLOUR_SUGGESTION([
      { value: 'Black', color_hex: '#111827' },
      { value: 'Silver', color_hex: '#C0C4CC' },
    ]),
  ],
  'memory-cards-and-flash': [
    {
      name: 'Capacity',
      values: [{ value: '64GB' }, { value: '128GB' }, { value: '256GB' }],
    },
  ],
  'power-banks-and-chargers': [
    COLOUR_SUGGESTION([
      { value: 'Black', color_hex: '#111827' },
      { value: 'White', color_hex: '#F9FAFB' },
    ]),
    {
      name: 'Capacity',
      values: [{ value: '10000mAh' }, { value: '20000mAh' }, { value: '27000mAh' }],
    },
    {
      name: 'Plug',
      values: [{ value: 'UK 3-pin' }, { value: 'EU 2-pin' }],
    },
  ],
  'computer-accessories': [
    COLOUR_SUGGESTION([
      { value: 'Space Grey', color_hex: '#6B7280' },
      { value: 'Silver', color_hex: '#C0C4CC' },
    ]),
    {
      name: 'Interface',
      values: [{ value: 'USB-C' }],
    },
  ],
  'solar-and-inverters': [
    {
      name: 'Capacity',
      values: [{ value: '1.5KVA' }, { value: '2.5KVA' }, { value: '3.5KVA' }],
    },
    {
      name: 'Battery Voltage',
      values: [{ value: '12V' }, { value: '24V' }],
    },
  ],
  'tvs-and-home-theatre': [
    {
      name: 'Screen Size',
      values: [{ value: '32"' }, { value: '43"' }, { value: '55"' }],
    },
    {
      name: 'Resolution',
      values: [{ value: 'HD Ready' }, { value: 'Full HD' }, { value: '4K UHD' }],
    },
  ],
  'storage-drives': [
    {
      name: 'Capacity',
      values: [{ value: '256GB' }, { value: '512GB' }, { value: '1TB' }, { value: '2TB' }],
    },
  ],
  speakers: [
    COLOUR_SUGGESTION([
      { value: 'Black', color_hex: '#111827' },
      { value: 'Blue', color_hex: '#2563EB' },
      { value: 'Red', color_hex: '#DC2626' },
    ]),
  ],
  tablets: [
    COLOUR_SUGGESTION([
      { value: 'Silver', color_hex: '#C0C4CC' },
      { value: 'Graphite', color_hex: '#374151' },
    ]),
    {
      name: 'Storage',
      values: [{ value: '64GB' }, { value: '128GB' }, { value: '256GB' }],
    },
  ],
};

const GENERAL_SUGGESTIONS: VariationOptionSuggestion[] = [
  COLOUR_SUGGESTION([
    { value: 'Black', color_hex: '#111827' },
    { value: 'White', color_hex: '#F9FAFB' },
  ]),
  {
    name: 'Size',
    values: [{ value: 'Small' }, { value: 'Medium' }, { value: 'Large' }],
  },
];

export function getVariationOptionSuggestions(
  categorySlug?: string | null
): VariationOptionSuggestion[] {
  if (categorySlug && CATEGORY_SUGGESTIONS[categorySlug]) {
    return CATEGORY_SUGGESTIONS[categorySlug];
  }
  return GENERAL_SUGGESTIONS;
}
