'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Product, ProductOption, ProductVariant } from '@/types';
import {
  findVariantForSelections,
  getInitialSelections,
  getSelectableOptions,
  getSelectableVariants,
  getVariantAvailabilityInfo,
  getVariantPrice,
  getVariantStock,
  isSelectionComplete,
  normalizeKey,
  variantHasOwnStock,
  variantInfoFromVariant,
  variantLabelFromVariant,
} from '@/lib/product-variations';
import {
  getAvailabilityInfo,
  getDiscountPercentage,
  getEffectivePrice,
  isSaleActive,
} from '@/lib/utils';

export interface UseProductVariantResult {
  options: ProductOption[];
  variants: ProductVariant[];
  hasChoices: boolean;
  selections: Record<string, string>;
  onSelectionsChange: (next: Record<string, string>) => void;
  selectedVariant: ProductVariant | null;
  allSelected: boolean;
  selectionValid: boolean;
  remainingOptionNames: string[];
  availability: ReturnType<typeof getAvailabilityInfo>;
  price: number;
  compareAtPrice: number | null;
  discount: number;
  maxStock: number;
  variantLabel?: string;
  variantInfo?: Record<string, string>;
}

/**
 * Single source of truth for PDP/QuickView option selection, variant pricing,
 * stock and availability. Single-value options are pre-selected so those
 * products stay immediately purchasable; multi-value choices require input.
 */
export function useProductVariant(product: Product): UseProductVariantResult {
  const options = useMemo(() => getSelectableOptions(product), [product]);
  const variants = useMemo(() => getSelectableVariants(product), [product]);
  const hasChoices = options.length > 0 && variants.length > 0;

  const [selections, setSelections] = useState<Record<string, string>>(() =>
    hasChoices ? getInitialSelections(options) : {}
  );

  useEffect(() => {
    setSelections(hasChoices ? getInitialSelections(options) : {});
    // Reset only when a different product is rendered into this component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id]);

  const onSelectionsChange = useCallback((next: Record<string, string>) => {
    setSelections(next);
  }, []);

  const allSelected = useMemo(
    () => isSelectionComplete(options, selections),
    [options, selections]
  );

  const remainingOptionNames = useMemo(
    () =>
      options
        .filter((option) => {
          const selected = selections[option.name];
          if (!selected) return true;
          const selectedKey = normalizeKey(selected);
          return !(option.values ?? []).some(
            (value) => normalizeKey(value.value) === selectedKey
          );
        })
        .map((option) => option.name),
    [options, selections]
  );

  const selectedVariant = useMemo(
    () =>
      hasChoices
        ? findVariantForSelections(options, variants, selections)
        : null,
    [hasChoices, options, variants, selections]
  );

  const selectionValid = !hasChoices || (allSelected && Boolean(selectedVariant));

  const availability = useMemo(
    () =>
      hasChoices && selectedVariant
        ? getVariantAvailabilityInfo(product, selectedVariant)
        : getAvailabilityInfo(product),
    [hasChoices, product, selectedVariant]
  );

  const baseEffectivePrice = getEffectivePrice(product);
  const price =
    hasChoices && selectedVariant
      ? getVariantPrice(product, selectedVariant)
      : baseEffectivePrice;

  let compareAtPrice: number | null = null;
  if (
    hasChoices &&
    selectedVariant &&
    selectedVariant.price !== null &&
    selectedVariant.price !== undefined
  ) {
    if (price < product.price) compareAtPrice = product.price;
  } else if (isSaleActive(product)) {
    compareAtPrice = product.price;
  }
  const discount =
    compareAtPrice && compareAtPrice > price
      ? getDiscountPercentage(compareAtPrice, price)
      : 0;

  const selectedStock =
    hasChoices && selectedVariant
      ? getVariantStock(product, selectedVariant)
      : Number(product.stock_quantity ?? 0);
  const tracksVariantStock =
    Boolean(product.track_inventory) ||
    Boolean(selectedVariant && variantHasOwnStock(selectedVariant));
  const maxStock =
    product.availability_status === 'supplier_available'
      ? 50
      : tracksVariantStock
        ? Math.max(1, selectedStock)
        : 99;

  return {
    options,
    variants,
    hasChoices,
    selections,
    onSelectionsChange,
    selectedVariant,
    allSelected,
    selectionValid,
    remainingOptionNames,
    availability,
    price,
    compareAtPrice,
    discount,
    maxStock,
    variantLabel: variantLabelFromVariant(selectedVariant),
    variantInfo: variantInfoFromVariant(selectedVariant),
  };
}
