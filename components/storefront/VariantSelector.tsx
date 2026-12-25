'use client';

import React from 'react';
import type { Product, ProductOption, ProductVariant } from '@/types';
import {
  isColorOptionName,
  isOptionValueAvailable,
  normalizeKey,
  swatchHexForValue,
} from '@/lib/product-variations';

interface VariantSelectorProps {
  product: Product;
  options: ProductOption[];
  variants: ProductVariant[];
  selections: Record<string, string>;
  onSelectionsChange: (next: Record<string, string>) => void;
  remainingOptionNames: string[];
  allSelected: boolean;
  selectionValid: boolean;
  selectedVariant: ProductVariant | null;
  compact?: boolean;
}

function optionShowsSwatches(option: ProductOption): boolean {
  return (
    isColorOptionName(option.name) ||
    (option.values ?? []).some((value) => Boolean(value.color_hex))
  );
}

/**
 * Storefront option picker shared by the product page and quick view.
 * Unavailable values (out of stock or conflicting with other choices) are
 * disabled so shoppers can only build real, purchasable combinations.
 */
export function VariantSelector({
  product,
  options,
  variants,
  selections,
  onSelectionsChange,
  remainingOptionNames,
  allSelected,
  selectionValid,
  selectedVariant,
  compact = false,
}: VariantSelectorProps) {
  if (options.length === 0) return null;

  const choose = (optionName: string, value: string) => {
    onSelectionsChange({ ...selections, [optionName]: value });
  };

  return (
    <div className="space-y-3.5" data-testid="variant-selector">
      {options.map((option) => {
        const selected = selections[option.name] || '';
        const showSwatches = optionShowsSwatches(option);
        return (
          <div key={option.id || option.name}>
            <div className="mb-1.5 flex flex-wrap items-baseline gap-1.5">
              <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
                {option.name}
              </span>
              {selected ? (
                <span className="text-[12.5px] font-medium text-text-primary">{selected}</span>
              ) : (
                <span className="text-[12px] text-text-secondary">— choose one</span>
              )}
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label={option.name}>
              {(option.values ?? []).map((value) => {
                const isSelected = normalizeKey(selected) === normalizeKey(value.value);
                const available = isOptionValueAvailable(
                  product,
                  options,
                  variants,
                  selections,
                  option.name,
                  value.value
                );
                const hex = showSwatches
                  ? swatchHexForValue(value.value, value.color_hex)
                  : null;
                return (
                  <button
                    key={value.id || value.value}
                    type="button"
                    onClick={() => choose(option.name, value.value)}
                    aria-pressed={isSelected}
                    aria-label={`${option.name}: ${value.value}${
                      available ? '' : ' (unavailable)'
                    }`}
                    disabled={!available && !isSelected}
                    title={available ? undefined : 'Not available with this selection'}
                    className={`inline-flex items-center gap-1.5 rounded-lg border font-medium transition-colors ${
                      compact ? 'px-3 py-1.5 text-[12.5px]' : 'px-3.5 py-2 text-[13px]'
                    } ${
                      isSelected
                        ? 'border-royal_purple bg-royal_purple text-white shadow-sm'
                        : available
                          ? 'border-border-subtle bg-white text-text-primary hover:border-royal_purple/50 cursor-pointer'
                          : 'border-border-subtle bg-neutral-50 text-text-secondary/50 cursor-not-allowed line-through'
                    }`}
                  >
                    {hex && (
                      <span
                        aria-hidden="true"
                        className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/15"
                        style={{ backgroundColor: hex }}
                      />
                    )}
                    {value.value}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {!allSelected && remainingOptionNames.length > 0 && (
        <p className="text-[12px] text-text-secondary" data-testid="variant-hint">
          Select {remainingOptionNames.join(', ')} to continue.
        </p>
      )}
      {allSelected && !selectionValid && (
        <p className="text-[12.5px] font-medium text-destructive" role="alert">
          That option combination is not available. Please choose a different option.
        </p>
      )}
      {selectedVariant?.sku && (
        <p className="text-[12px] text-text-secondary">
          Selected SKU: <span className="font-medium text-text-primary">{selectedVariant.sku}</span>
        </p>
      )}
    </div>
  );
}
