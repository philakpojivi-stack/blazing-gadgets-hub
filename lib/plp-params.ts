import type { PlpFilters } from '@/components/storefront/PlpClient';

export const PLP_PAGE_SIZE = 12;

/**
 * Old category slugs that still appear in bookmarks, shared links or cached
 * pages. They resolve to the current storefront slug so links never dead-end
 * after a category rename/merge.
 */
export const LEGACY_CATEGORY_SLUGS: Record<string, string> = {
  'computers-and-laptops': 'laptops',
  'laptops-and-computers': 'laptops',
  'desktops-and-monitors': 'laptops',
  'computing': 'laptops',
  'household-and-office': 'phones-and-tablets',
  'hubs-and-docking': 'computer-accessories',
  'laptop-and-computer-accessories': 'computer-accessories',
  'laptop-accessories': 'computer-accessories',
  'mobile-phones': 'smartphones',
  'mobile-accessories': 'phone-accessories',
  // 030 merged these two, 031 split them back into marketplace-style departments.
  'electronics-and-home-appliances': 'electronics',
  'electronics-and-appliances': 'electronics',
  'appliance': 'appliances',
  'home-appliances-and-electronics': 'appliances',
  'solar-and-power': 'power-and-solar-solutions',
  'storage-and-networking': 'storage-routers-and-mifi',
  'routers-and-mifi': 'storage-routers-and-mifi',
};

/** Map a legacy category slug onto its current slug (or return it unchanged). */
export function resolveCategorySlug(slug: string | undefined): string | undefined {
  if (!slug) return undefined;
  return LEGACY_CATEGORY_SLUGS[slug] || slug;
}

type RawSearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

function positiveNumber(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? num : undefined;
}

export function parsePlpParams(searchParams: RawSearchParams): PlpFilters {
  const category = resolveCategorySlug(first(searchParams.category));
  const q = first(searchParams.q);
  const brand = first(searchParams.brand);
  const conditionRaw = first(searchParams.condition);
  const condition = ['new', 'used', 'refurbished'].includes(conditionRaw || '')
    ? (conditionRaw as 'new' | 'used' | 'refurbished')
    : undefined;
  const originRaw = first(searchParams.origin);
  const origin = ['local', 'global'].includes(originRaw || '')
    ? (originRaw as 'local' | 'global')
    : undefined;
  const availabilityRaw = first(searchParams.availability);
  const availability = ['in_stock', 'supplier_available', 'out_of_stock'].includes(availabilityRaw || '')
    ? availabilityRaw
    : undefined;
  const minPrice = positiveNumber(first(searchParams.minPrice));
  const maxPrice = positiveNumber(first(searchParams.maxPrice));
  const minRating = positiveNumber(first(searchParams.minRating));
  const sortRaw = first(searchParams.sort);
  const sort = ['newest', 'price-asc', 'price-desc', 'popular', 'rating', 'name'].includes(sortRaw || '')
    ? sortRaw
    : undefined;
  const deals = first(searchParams.deals) === 'true' || undefined;
  const pageRaw = positiveNumber(first(searchParams.page));
  const page = pageRaw && pageRaw >= 1 ? Math.floor(pageRaw) : undefined;

  return {
    category: category || undefined,
    q: q?.trim() || undefined,
    brand: brand || undefined,
    condition,
    origin,
    availability,
    minPrice,
    maxPrice: maxPrice !== undefined ? maxPrice : undefined,
    minRating: minRating || undefined,
    sort,
    deals,
    page,
  };
}

export function plpFiltersToQuery(filters: PlpFilters): Record<string, unknown> {
  const limit = PLP_PAGE_SIZE;
  const page = Math.max(1, filters.page || 1);
  return {
    categorySlug: filters.category,
    q: filters.q,
    search: filters.q,
    brand: filters.brand,
    condition: filters.condition,
    origin: filters.origin,
    availability: filters.availability as 'in_stock' | 'supplier_available' | 'out_of_stock' | undefined,
    minPrice: filters.minPrice,
    maxPrice: filters.maxPrice,
    minRating: filters.minRating,
    sort: filters.sort || 'newest',
    dealsOnly: filters.deals,
    limit,
    offset: (page - 1) * limit,
  };
}
