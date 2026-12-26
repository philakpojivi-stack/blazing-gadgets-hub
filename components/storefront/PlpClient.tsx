'use client';

import React, { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, SlidersHorizontal, Star, X } from 'lucide-react';
import type { Category, Product, SiteSettings } from '@/types';
import { ProductCard } from '@/components/storefront/ProductCard';
import { Button } from '@/components/ui/Button';
import { getCategoryDescendantIds, getStorefrontCategoryGroups } from '@/lib/categories';
import { formatCurrency } from '@/lib/utils';
import type { ShopContent } from '@/lib/storefront-content';

export interface PlpFilters {
  category?: string;
  q?: string;
  brand?: string;
  condition?: 'new' | 'used' | 'refurbished';
  origin?: 'local' | 'global';
  availability?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  sort?: string;
  deals?: boolean;
  page?: number;
}

interface PlpClientProps {
  initialProducts: Product[];
  total: number;
  categories: Category[];
  brands: string[];
  settings: SiteSettings;
  initialFilters: PlpFilters;
  basePath?: string;
  pageSize?: number;
  lockedDeals?: boolean;
  content: ShopContent;
}

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
  { value: 'popular', label: 'Most Popular' },
  { value: 'rating', label: 'Top Rated' },
];

const AVAILABILITY_OPTIONS = [
  { value: '', label: 'All availability' },
  { value: 'in_stock', label: 'In Stock' },
  { value: 'supplier_available', label: 'Available from Supplier' },
  { value: 'out_of_stock', label: 'Out of Stock' },
];

const PRICE_PRESETS = [
  { label: 'Under ₦50,000', min: undefined, max: 50000 },
  { label: '₦50,000 – ₦150,000', min: 50000, max: 150000 },
  { label: '₦150,000 – ₦400,000', min: 150000, max: 400000 },
  { label: 'Above ₦400,000', min: 400000, max: undefined },
];

export function PlpClient({
  initialProducts,
  total,
  categories,
  brands,
  settings,
  initialFilters,
  basePath = '/products',
  pageSize = 12,
  lockedDeals = false,
  content,
}: PlpClientProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const [filters, setFilters] = useState<PlpFilters>(initialFilters);
  const [minInput, setMinInput] = useState(initialFilters.minPrice?.toString() || '');
  const [maxInput, setMaxInput] = useState(initialFilters.maxPrice?.toString() || '');

  useEffect(() => {
    setFilters(initialFilters);
    setMinInput(initialFilters.minPrice?.toString() || '');
    setMaxInput(initialFilters.maxPrice?.toString() || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    initialFilters.category,
    initialFilters.q,
    initialFilters.brand,
    initialFilters.condition,
    initialFilters.origin,
    initialFilters.availability,
    initialFilters.minPrice,
    initialFilters.maxPrice,
    initialFilters.minRating,
    initialFilters.sort,
    initialFilters.deals,
    initialFilters.page,
  ]);

  const topCategories = getStorefrontCategoryGroups(categories);
  const selectedCategory = categories.find((c) => c.slug === filters.category);
  const subCategories = selectedCategory
    ? categories.filter((c) => c.parent_id === selectedCategory.id)
    : [];
  const isTopCategoryActive = (category: Category) =>
    selectedCategory
      ? getCategoryDescendantIds(categories, category.id).includes(selectedCategory.id)
      : false;

  const navigate = (next: PlpFilters) => {
    setFilters(next);
    const params = new URLSearchParams();
    if (next.category) params.set('category', next.category);
    if (next.q) params.set('q', next.q);
    if (next.brand) params.set('brand', next.brand);
    if (next.condition) params.set('condition', next.condition);
    if (next.origin) params.set('origin', next.origin);
    if (next.availability) params.set('availability', next.availability);
    if (next.minPrice !== undefined) params.set('minPrice', String(next.minPrice));
    if (next.maxPrice !== undefined) params.set('maxPrice', String(next.maxPrice));
    if (next.minRating) params.set('minRating', String(next.minRating));
    if (next.sort && next.sort !== 'newest') params.set('sort', next.sort);
    if (next.deals || lockedDeals) params.set('deals', 'true');
    if (next.page && next.page > 1) params.set('page', String(next.page));
    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `${basePath}?${qs}` : basePath);
    });
  };

  const updateFilter = (patch: Partial<PlpFilters>) => {
    navigate({ ...filters, ...patch, page: undefined });
  };

  const clearAll = () => {
    navigate({ deals: lockedDeals ? true : undefined });
  };

  const applyPriceRange = (e: React.FormEvent) => {
    e.preventDefault();
    const min = minInput.trim() ? Number(minInput) : undefined;
    const max = maxInput.trim() ? Number(maxInput) : undefined;
    updateFilter({
      minPrice: min !== undefined && Number.isFinite(min) && min >= 0 ? min : undefined,
      maxPrice: max !== undefined && Number.isFinite(max) && max >= 0 ? max : undefined,
    });
  };

  const activeFilterCount = [
    filters.category,
    filters.q,
    filters.brand,
    filters.condition,
    filters.origin,
    filters.availability,
    filters.minPrice !== undefined,
    filters.maxPrice !== undefined,
    filters.minRating,
  ].filter(Boolean).length;

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.max(1, filters.page || 1);

  const FilterPanel = (
    <div className="space-y-6">
      <div className="flex items-center justify-between lg:hidden">
        <h2 className="font-display font-bold text-[17px]">Filters</h2>
        <button
          type="button"
          onClick={() => setMobileFiltersOpen(false)}
          aria-label="Close filters"
          className="p-2 rounded-lg hover:bg-soft_lavender_grey cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Categories */}
      <div>
        <h3 className="font-display font-bold text-[14px] uppercase tracking-wide text-text-primary mb-3">
          Categories
        </h3>
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => updateFilter({ category: undefined })}
            className={`w-full text-left px-3 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
              !filters.category
                ? 'bg-royal_purple text-white'
                : 'text-text-secondary hover:bg-soft_lavender_grey hover:text-text-primary'
            }`}
          >
            All Products
          </button>
          {topCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => updateFilter({ category: cat.slug })}
              className={`w-full text-left px-3 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                isTopCategoryActive(cat)
                  ? 'bg-royal_purple text-white'
                  : 'text-text-secondary hover:bg-soft_lavender_grey hover:text-text-primary'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
        {subCategories.length > 0 && (
          <div className="mt-3 pl-3 border-l-2 border-royal_purple/20 space-y-1">
            <p className="text-[11px] uppercase tracking-wide text-text-secondary font-semibold px-2 pb-1">
              Refine
            </p>
            {subCategories.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => updateFilter({ category: sub.slug })}
                className={`w-full text-left px-3 py-1.5 rounded-lg text-[13px] transition-colors cursor-pointer ${
                  filters.category === sub.slug
                    ? 'bg-royal_purple-soft text-royal_purple font-semibold'
                    : 'text-text-secondary hover:text-text-primary hover:bg-soft_lavender_grey'
                }`}
              >
                {sub.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Brand */}
      {brands.length > 0 && (
        <div>
          <h3 className="font-display font-bold text-[14px] uppercase tracking-wide text-text-primary mb-3">
            Brand
          </h3>
          <select
            value={filters.brand || ''}
            onChange={(e) => updateFilter({ brand: e.target.value || undefined })}
            className="w-full h-10 px-3 rounded-lg border border-border-subtle bg-white text-[13px] focus:outline-none focus:border-royal_purple"
          >
            <option value="">All brands</option>
            {brands.map((brand) => (
              <option key={brand} value={brand}>
                {brand}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Condition */}
      <div>
        <h3 className="font-display font-bold text-[14px] uppercase tracking-wide text-text-primary mb-3">
          Condition
        </h3>
        <div className="space-y-2">
          {[
            { value: 'all', label: 'All Conditions' },
            { value: 'new', label: 'Brand New' },
            { value: 'used', label: 'Used (Pre-owned)' },
            { value: 'refurbished', label: 'Refurbished' },
          ].map((opt) => (
            <label key={opt.value} className="flex items-center gap-2.5 text-[13px] text-text-secondary cursor-pointer">
              <input
                type="radio"
                name="condition"
                checked={(filters.condition || 'all') === opt.value}
                onChange={() =>
                  updateFilter({
                    condition:
                      opt.value === 'all'
                        ? undefined
                        : (opt.value as PlpFilters['condition']),
                  })
                }
                className="accent-[#5B2E91] cursor-pointer"
              />
              {opt.label}
            </label>
          ))}
        </div>
      </div>

      {/* Shipping Origin */}
      <div>
        <h3 className="font-display font-bold text-[14px] uppercase tracking-wide text-text-primary mb-3">
          Shipping Origin
        </h3>
        <div className="space-y-2">
          {[
            { value: 'all', label: 'All Origins' },
            { value: 'local', label: 'Local Dispatch' },
            { value: 'global', label: 'Global / International (7–14d)' },
          ].map((opt) => (
            <label key={opt.value} className="flex items-center gap-2.5 text-[13px] text-text-secondary cursor-pointer">
              <input
                type="radio"
                name="origin"
                checked={(filters.origin || 'all') === opt.value}
                onChange={() =>
                  updateFilter({
                    origin:
                      opt.value === 'all' ? undefined : (opt.value as PlpFilters['origin']),
                  })
                }
                className="accent-[#5B2E91] cursor-pointer"
              />
              {opt.label}
            </label>
          ))}
        </div>
      </div>

      {/* Availability */}
      <div>
        <h3 className="font-display font-bold text-[14px] uppercase tracking-wide text-text-primary mb-3">
          Availability
        </h3>
        <div className="space-y-2">
          {AVAILABILITY_OPTIONS.map((opt) => (
            <label key={opt.value || 'all'} className="flex items-center gap-2.5 text-[13px] text-text-secondary cursor-pointer">
              <input
                type="radio"
                name="availability"
                checked={(filters.availability || '') === opt.value}
                onChange={() => updateFilter({ availability: opt.value || undefined })}
                className="accent-[#5B2E91] cursor-pointer"
              />
              {opt.label}
            </label>
          ))}
        </div>
      </div>

      {/* Price in Naira */}
      <div>
        <h3 className="font-display font-bold text-[14px] uppercase tracking-wide text-text-primary mb-3">
          Price ({settings.currency_symbol})
        </h3>
        <div className="flex flex-wrap gap-2 mb-3">
          {PRICE_PRESETS.map((preset) => {
            const active =
              filters.minPrice === preset.min && filters.maxPrice === preset.max;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() =>
                  updateFilter({
                    minPrice: preset.min,
                    maxPrice: preset.max,
                  })
                }
                className={`px-2.5 py-1.5 rounded-lg text-[12px] font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'border-royal_purple bg-royal_purple-soft text-royal_purple'
                    : 'border-border-subtle text-text-secondary hover:border-royal_purple/40'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <form onSubmit={applyPriceRange} className="flex items-center gap-2">
          <input
            type="number"
            min={0}
            inputMode="numeric"
            value={minInput}
            onChange={(e) => setMinInput(e.target.value)}
            placeholder="Min"
            aria-label="Minimum price in Naira"
            className="w-full h-10 px-3 rounded-lg border border-border-subtle text-[13px] focus:outline-none focus:border-royal_purple"
          />
          <span className="text-text-secondary text-[13px]">–</span>
          <input
            type="number"
            min={0}
            inputMode="numeric"
            value={maxInput}
            onChange={(e) => setMaxInput(e.target.value)}
            placeholder="Max"
            aria-label="Maximum price in Naira"
            className="w-full h-10 px-3 rounded-lg border border-border-subtle text-[13px] focus:outline-none focus:border-royal_purple"
          />
          <button
            type="submit"
            className="shrink-0 h-10 px-3 rounded-lg bg-soft_lavender_grey text-[12px] font-semibold text-royal_purple hover:bg-royal_purple hover:text-white transition-colors cursor-pointer"
          >
            Go
          </button>
        </form>
      </div>

      {/* Rating */}
      <div>
        <h3 className="font-display font-bold text-[14px] uppercase tracking-wide text-text-primary mb-3">
          Customer Rating
        </h3>
        <div className="space-y-2">
          {[
            { value: 4, label: '4 stars & up' },
            { value: 3, label: '3 stars & up' },
          ].map((opt) => (
            <label key={opt.value} className="flex items-center gap-2.5 text-[13px] text-text-secondary cursor-pointer">
              <input
                type="radio"
                name="rating"
                checked={filters.minRating === opt.value}
                onChange={() => updateFilter({ minRating: opt.value })}
                className="accent-[#5B2E91] cursor-pointer"
              />
              <span className="inline-flex items-center gap-1">
                {opt.value} <Star className="w-3.5 h-3.5 fill-champagne_gold text-champagne_gold" /> & up
              </span>
            </label>
          ))}
          <label className="flex items-center gap-2.5 text-[13px] text-text-secondary cursor-pointer">
            <input
              type="radio"
              name="rating"
              checked={!filters.minRating}
              onChange={() => updateFilter({ minRating: undefined })}
              className="accent-[#5B2E91] cursor-pointer"
            />
            Any rating
          </label>
        </div>
      </div>

      {activeFilterCount > 0 && (
        <Button variant="outline" size="sm" onClick={clearAll} className="w-full">
          Clear all filters
        </Button>
      )}
    </div>
  );

  return (
    <div className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-8 lg:py-10">
      <div className="mb-6">
        <nav aria-label="Breadcrumb" className="text-[12px] text-text-secondary mb-2">
          <a href="/" className="hover:text-royal_purple">Home</a>
          <span className="mx-1.5">/</span>
          <span
            className="text-text-primary font-medium"
            data-bg-field={
              filters.q
                ? 'searchBreadcrumbPrefix'
                : lockedDeals
                ? 'dealsBreadcrumb'
                : 'shopBreadcrumb'
            }
          >
            {filters.q
              ? `${content.searchBreadcrumbPrefix} "${filters.q}"`
              : lockedDeals
              ? content.dealsBreadcrumb
              : content.shopBreadcrumb}
          </span>
        </nav>
        <h1
          className="font-display font-extrabold text-[28px] sm:text-[34px] leading-tight tracking-tight"
          data-bg-field={
            filters.q
              ? 'searchTitlePrefix'
              : selectedCategory
              ? undefined
              : lockedDeals
              ? 'dealsTitle'
              : 'allProductsTitle'
          }
        >
          {filters.q
            ? `${content.searchTitlePrefix} "${filters.q}"`
            : selectedCategory
            ? selectedCategory.name
            : lockedDeals
            ? content.dealsTitle
            : content.allProductsTitle}
        </h1>
        {selectedCategory?.description && (
          <p className="text-[14px] text-text-secondary mt-2 max-w-2xl">{selectedCategory.description}</p>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <aside className="hidden lg:block lg:col-span-3">
          <div className="sticky top-24 rounded-2xl border border-border-subtle bg-white p-5">
            {FilterPanel}
          </div>
        </aside>

        <div className="lg:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="lg:hidden inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-border-subtle bg-white text-[13px] font-semibold cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
                Filters {activeFilterCount > 0 && `(${activeFilterCount})`}
              </button>
              <p className="text-[13px] text-text-secondary">
                {pending
                  ? 'Updating…'
                  : (
                    <>
                      {total}{' '}
                      <span data-bg-field={total === 1 ? 'resultsSingular' : 'resultsPlural'}>
                        {total === 1 ? content.resultsSingular : content.resultsPlural}
                      </span>
                    </>
                  )}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="plp-sort" className="text-[13px] text-text-secondary">
                Sort by
              </label>
              <select
                id="plp-sort"
                value={filters.sort || 'newest'}
                onChange={(e) => updateFilter({ sort: e.target.value })}
                className="h-10 px-3 rounded-lg border border-border-subtle bg-white text-[13px] font-medium focus:outline-none focus:border-royal_purple"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Active filter chips */}
          {(activeFilterCount > 0 || (filters.deals && !lockedDeals)) && (
            <div className="flex flex-wrap gap-2 mb-5">
              {filters.q && (
                <FilterChip label={`Search: ${filters.q}`} onRemove={() => updateFilter({ q: undefined })} />
              )}
              {filters.category && (
                <FilterChip
                  label={selectedCategory?.name || filters.category}
                  onRemove={() => updateFilter({ category: undefined })}
                />
              )}
              {filters.brand && (
                <FilterChip label={filters.brand} onRemove={() => updateFilter({ brand: undefined })} />
              )}
              {filters.condition && (
                <FilterChip
                  label={
                    filters.condition === 'new'
                      ? 'Brand New'
                      : filters.condition === 'used'
                        ? 'Used (Pre-owned)'
                        : 'Refurbished'
                  }
                  onRemove={() => updateFilter({ condition: undefined })}
                />
              )}
              {filters.origin && (
                <FilterChip
                  label={
                    filters.origin === 'global'
                      ? 'Global / International'
                      : 'Local Dispatch'
                  }
                  onRemove={() => updateFilter({ origin: undefined })}
                />
              )}
              {filters.availability && (
                <FilterChip
                  label={AVAILABILITY_OPTIONS.find((o) => o.value === filters.availability)?.label || filters.availability}
                  onRemove={() => updateFilter({ availability: undefined })}
                />
              )}
              {filters.minPrice !== undefined && (
                <FilterChip
                  label={`From ${formatCurrency(filters.minPrice, settings.currency_symbol, settings.currency_code)}`}
                  onRemove={() => updateFilter({ minPrice: undefined })}
                />
              )}
              {filters.maxPrice !== undefined && (
                <FilterChip
                  label={`Up to ${formatCurrency(filters.maxPrice, settings.currency_symbol, settings.currency_code)}`}
                  onRemove={() => updateFilter({ maxPrice: undefined })}
                />
              )}
              {filters.minRating && (
                <FilterChip
                  label={`${filters.minRating}★ & up`}
                  onRemove={() => updateFilter({ minRating: undefined })}
                />
              )}
              {filters.deals && !lockedDeals && (
                <FilterChip label="On sale" onRemove={() => updateFilter({ deals: undefined })} />
              )}
            </div>
          )}

          {initialProducts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-royal_purple/25 bg-background-lavender px-6 py-16 text-center">
              <h2 data-bg-field="emptyTitle" className="font-display font-bold text-[20px] mb-2">{content.emptyTitle}</h2>
              <p data-bg-field="emptyBody" className="text-[14px] text-text-secondary max-w-md mx-auto mb-6">
                {content.emptyBody}
              </p>
              {activeFilterCount > 0 ? (
                <Button variant="primary" onClick={clearAll} data-bg-field="clearFiltersLabel">
                  {content.clearFiltersLabel}
                </Button>
              ) : (
                <a href="/categories">
                  <Button variant="primary" data-bg-field="browseCategoriesLabel">{content.browseCategoriesLabel}</Button>
                </a>
              )}
            </div>
          ) : (
            <div className={`grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 lg:gap-5 ${pending ? 'opacity-60' : ''}`}>
              {initialProducts.map((product, idx) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  index={idx}
                  currencySymbol={settings.currency_symbol}
                  currencyCode={settings.currency_code}
                  priority={idx < 2}
                />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="mt-10 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => navigate({ ...filters, page: currentPage - 1 })}
                className="inline-flex items-center gap-1 h-10 px-3 rounded-lg border border-border-subtle bg-white text-[13px] font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:border-royal_purple/40 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" /> Prev
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
                .map((p, idx, arr) => (
                  <React.Fragment key={p}>
                    {idx > 0 && arr[idx - 1] < p - 1 && (
                      <span className="text-text-secondary text-[13px] px-1">…</span>
                    )}
                    <button
                      type="button"
                      onClick={() => navigate({ ...filters, page: p })}
                      aria-current={p === currentPage ? 'page' : undefined}
                      className={`h-10 min-w-[40px] px-3 rounded-lg text-[13px] font-semibold cursor-pointer transition-colors ${
                        p === currentPage
                          ? 'bg-royal_purple text-white'
                          : 'border border-border-subtle bg-white hover:border-royal_purple/40'
                      }`}
                    >
                      {p}
                    </button>
                  </React.Fragment>
                ))}
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => navigate({ ...filters, page: currentPage + 1 })}
                className="inline-flex items-center gap-1 h-10 px-3 rounded-lg border border-border-subtle bg-white text-[13px] font-medium disabled:opacity-40 disabled:cursor-not-allowed hover:border-royal_purple/40 cursor-pointer"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile filters drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-text-primary/40 backdrop-blur-sm"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="relative z-10 ml-auto h-full w-full max-w-sm bg-white overflow-y-auto p-5">
            {FilterPanel}
            <Button variant="primary" className="w-full mt-6" onClick={() => setMobileFiltersOpen(false)}>
              Show {total} results
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-royal_purple-soft text-royal_purple text-[12px] font-medium">
      {label}
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove filter ${label}`}
        className="hover:text-royal_purple-hover cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </span>
  );
}
