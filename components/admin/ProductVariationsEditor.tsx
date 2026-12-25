'use client';

import React from 'react';
import { Layers, Palette, Plus, Power, PowerOff, Sparkles, Trash2 } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import {
  getVariationOptionSuggestions,
  hasSkippedVariationDrafts,
  isColorOptionName,
  normalizeKey,
  reconcileVariantDrafts,
  swatchHexForValue,
  type OptionDraft,
  type OptionValueDraft,
  type VariantDraft,
  type VariationOptionSuggestion,
} from '@/lib/product-variations';

interface ProductVariationsEditorProps {
  options: OptionDraft[];
  variants: VariantDraft[];
  onChange: (next: { options: OptionDraft[]; variants: VariantDraft[] }) => void;
  categorySlug?: string;
  categoryName?: string;
  basePrice?: string;
  productStock?: string;
}

const inputClass =
  'w-full h-10 px-3 rounded-lg border border-border-subtle bg-white text-[13px] text-text-primary focus:outline-none focus:border-royal_purple focus:ring-2 focus:ring-royal_purple/15';

function optionHasColor(option: OptionDraft): boolean {
  return isColorOptionName(option.name) || option.values.some((value) => Boolean(value.color_hex));
}

function valueHexFor(
  options: OptionDraft[],
  optionName: string,
  value: string
): string | null {
  const optionKey = normalizeKey(optionName);
  const option = options.find((item) => normalizeKey(item.name) === optionKey);
  const match = option?.values.find(
    (item) => normalizeKey(item.value) === normalizeKey(value)
  );
  return swatchHexForValue(value, match?.color_hex);
}

export function ProductVariationsEditor({
  options,
  variants,
  onChange,
  categorySlug,
  categoryName,
  basePrice,
  productStock,
}: ProductVariationsEditorProps) {
  const suggestions = getVariationOptionSuggestions(categorySlug);
  const pricePlaceholder =
    basePrice && basePrice.trim() !== '' && Number.isFinite(Number(basePrice))
      ? `Base: ${formatCurrency(Number(basePrice))}`
      : 'Use product price';
  const stockPlaceholder =
    productStock && productStock.trim() !== ''
      ? `Shared (${Math.max(0, Math.floor(Number(productStock) || 0))} in stock)`
      : 'Shared product stock';

  const commitOptions = (nextOptions: OptionDraft[], nextVariants?: VariantDraft[]) => {
    const incomplete = nextOptions.some(
      (option) => !option.name.trim() || option.values.some((value) => !value.value.trim())
    );
    if (incomplete) {
      // Keep existing variants (and their IDs/prices/stock) while the admin is
      // mid-edit, then reconcile combinations once the inputs are complete.
      onChange({ options: nextOptions, variants: nextVariants ?? variants });
      return;
    }
    onChange({
      options: nextOptions,
      variants: reconcileVariantDrafts(nextOptions, nextVariants ?? variants),
    });
  };

  const applySuggestion = (suggestion: VariationOptionSuggestion) => {
    const suggestionName = suggestion.name.trim();
    const existingIndex = options.findIndex(
      (option) => normalizeKey(option.name) === normalizeKey(suggestionName)
    );

    if (existingIndex === -1) {
      const nextOption: OptionDraft = {
        name: suggestionName,
        is_active: true,
        values: suggestion.values.map((value) => ({
          value: value.value,
          color_hex: value.color_hex || '',
        })),
      };
      commitOptions([...options, nextOption]);
      return;
    }

    const nextOptions = options.map((option, index) => {
      if (index !== existingIndex) return option;
      const nextValues: OptionValueDraft[] = option.values.map((value) => {
        const match = suggestion.values.find(
          (candidate) => normalizeKey(candidate.value) === normalizeKey(value.value)
        );
        if (!value.color_hex && match?.color_hex) {
          return { ...value, color_hex: match.color_hex };
        }
        return value;
      });
      for (const candidate of suggestion.values) {
        const exists = nextValues.some(
          (value) => normalizeKey(value.value) === normalizeKey(candidate.value)
        );
        if (!exists) {
          nextValues.push({
            value: candidate.value,
            color_hex: candidate.color_hex || '',
          });
        }
      }
      return { ...option, values: nextValues };
    });
    commitOptions(nextOptions);
  };

  const addOption = () => {
    commitOptions([
      ...options,
      { name: '', is_active: true, values: [{ value: '', color_hex: '' }] },
    ]);
  };

  const removeOption = (optionIndex: number) => {
    commitOptions(options.filter((_, index) => index !== optionIndex));
  };

  const toggleOptionActive = (optionIndex: number) => {
    const nextOptions = options.map((option, index) =>
      index === optionIndex
        ? { ...option, is_active: option.is_active === false }
        : option
    );
    commitOptions(nextOptions);
  };

  const updateOptionName = (optionIndex: number, name: string) => {
    const currentOption = options[optionIndex];
    const oldKey = normalizeKey(currentOption?.name ?? '');
    const nextOptions = options.map((option, index) =>
      index === optionIndex ? { ...option, name } : option
    );
    if (!name.trim()) {
      commitOptions(nextOptions);
      return;
    }
    const knownNames = new Set(options.map((option) => normalizeKey(option.name)).filter(Boolean));
    const remapped = variants.map((variant) => ({
      ...variant,
      option_values: variant.option_values.map((pair) => {
        const pairKey = normalizeKey(pair.option_name);
        const matches = oldKey ? pairKey === oldKey : !knownNames.has(pairKey);
        return matches ? { ...pair, option_name: name } : pair;
      }),
    }));
    commitOptions(nextOptions, remapped);
  };

  const addValue = (optionIndex: number) => {
    const nextOptions = options.map((option, index) =>
      index === optionIndex
        ? { ...option, values: [...option.values, { value: '', color_hex: '' }] }
        : option
    );
    commitOptions(nextOptions);
  };

  const removeValue = (optionIndex: number, valueIndex: number) => {
    const nextOptions = options.map((option, index) =>
      index === optionIndex
        ? { ...option, values: option.values.filter((_, idx) => idx !== valueIndex) }
        : option
    );
    commitOptions(nextOptions);
  };

  const updateValue = (
    optionIndex: number,
    valueIndex: number,
    patch: Partial<OptionValueDraft>
  ) => {
    const currentOption = options[optionIndex];
    const currentValue = currentOption?.values[valueIndex]?.value ?? '';
    const nextOptions = options.map((option, index) =>
      index === optionIndex
        ? {
            ...option,
            values: option.values.map((value, idx) =>
              idx === valueIndex ? { ...value, ...patch } : value
            ),
          }
        : option
    );
    if (patch.value === undefined || !currentOption?.name.trim()) {
      commitOptions(nextOptions);
      return;
    }
    const oldKey = normalizeKey(currentValue);
    const knownValues = new Set(
      currentOption.values.map((value) => normalizeKey(value.value)).filter(Boolean)
    );
    const nextValue = patch.value;
    const optionKey = normalizeKey(currentOption.name);
    const remapped = variants.map((variant) => ({
      ...variant,
      option_values: variant.option_values.map((pair) => {
        if (normalizeKey(pair.option_name) !== optionKey) return pair;
        const pairValueKey = normalizeKey(pair.value);
        const matches = oldKey ? pairValueKey === oldKey : !knownValues.has(pairValueKey);
        return matches && nextValue.trim() ? { ...pair, value: nextValue } : pair;
      }),
    }));
    commitOptions(nextOptions, remapped);
  };

  const updateVariant = (variantIndex: number, patch: Partial<VariantDraft>) => {
    onChange({
      options,
      variants: variants.map((variant, index) =>
        index === variantIndex ? { ...variant, ...patch } : variant
      ),
    });
  };

  const optionSuggestionsFor = (name: string): VariationOptionSuggestion | undefined =>
    suggestions.find((suggestion) => normalizeKey(suggestion.name) === normalizeKey(name));
  const hasSkippedDrafts = hasSkippedVariationDrafts(options, variants);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display font-bold text-[19px] text-text-primary flex items-center gap-2">
          <Layers className="w-5 h-5 text-royal_purple" />
          Variations &amp; Options
        </h2>
        <p className="text-[12px] text-text-secondary leading-relaxed mt-1">
          Optional. Add real, verified choices only when this product genuinely has them — and you
          can publish the product now, then add variations later. Colour, size, capacity,
          configuration or any other variation can be used; combinations are generated
          automatically. Leave a variation&rsquo;s price blank to use the product price and its
          stock blank to share the product stock pool. Deactivated options stay saved here but
          are hidden from the storefront. Never invent options or stock you cannot fulfil.
        </p>
        {hasSkippedDrafts && (
          <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
            Some variation options are incomplete or invalid. You can still save or publish — those
            drafts will be skipped until they are fixed.
          </p>
        )}
      </div>

      <div className="rounded-xl border border-border-subtle bg-background-lavender/50 p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
            <Sparkles className="w-3.5 h-3.5 text-royal_purple" />
            {categoryName ? `${categoryName} presets` : 'Category presets'}
          </span>
          {suggestions.map((suggestion) => (
            <button
              key={suggestion.name}
              type="button"
              onClick={() => applySuggestion(suggestion)}
              className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-white px-2.5 py-1 text-[12px] font-semibold text-text-primary hover:border-royal_purple/50 hover:text-royal_purple transition-colors cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              {suggestion.name}
            </button>
          ))}
        </div>
        <p className="text-[11.5px] text-text-secondary leading-relaxed">
          Click a category preset to add an editable option group with common starting values,
          then adjust or remove values to match what you actually stock.
        </p>
        {!categorySlug && (
          <p className="text-[11.5px] text-text-secondary">
            Choose a category above for more specific presets.
          </p>
        )}
      </div>

      {options.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-subtle p-5 text-center space-y-3">
          <div className="w-10 h-10 rounded-full bg-background-lavender text-royal_purple flex items-center justify-center mx-auto">
            <Palette className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[13.5px] font-semibold text-text-primary">
              No variation options yet
            </p>
            <p className="text-[12px] text-text-secondary mt-0.5">
              Add an option group manually or start from a category preset above.
            </p>
          </div>
          <button
            type="button"
            onClick={addOption}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-border-subtle bg-white text-[12.5px] font-semibold text-text-primary hover:border-royal_purple/50 hover:text-royal_purple transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Option Group
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {options.map((option, optionIndex) => {
            const colorOption = optionHasColor(option);
            const suggestion = optionSuggestionsFor(option.name);
            const isActive = option.is_active !== false;
            const optionLabel = option.name || `option group ${optionIndex + 1}`;
            return (
              <div
                key={option.id ?? `option-${optionIndex}`}
                className={`rounded-xl border p-4 space-y-3 transition-colors ${
                  isActive
                    ? 'border-border-subtle bg-white'
                    : 'border-amber-200 bg-amber-50/40'
                }`}
                data-option-active={isActive}
              >
                <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                  <div className="flex-1">
                    <label
                      htmlFor={`variation-option-name-${optionIndex}`}
                      className="block text-[12px] font-medium text-text-primary mb-1.5"
                    >
                      Option group {optionIndex + 1} name
                    </label>
                    <input
                      id={`variation-option-name-${optionIndex}`}
                      type="text"
                      value={option.name}
                      onChange={(event) => updateOptionName(optionIndex, event.target.value)}
                      placeholder="e.g. Colour, Size, Storage"
                      className={inputClass}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleOptionActive(optionIndex)}
                      aria-pressed={isActive}
                      aria-label={`${isActive ? 'Deactivate' : 'Activate'} option group ${optionLabel}`}
                      title={
                        isActive
                          ? 'Active on the storefront — click to deactivate'
                          : 'Inactive and hidden from the storefront — click to activate'
                      }
                      className={`inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-lg border text-[12px] font-semibold transition-colors cursor-pointer ${
                        isActive
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                      }`}
                    >
                      {isActive ? (
                        <Power className="w-3.5 h-3.5" />
                      ) : (
                        <PowerOff className="w-3.5 h-3.5" />
                      )}
                      {isActive ? 'Active · Deactivate' : 'Inactive · Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeOption(optionIndex)}
                      className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-lg border border-red-200 bg-red-50 text-red-700 text-[12px] font-semibold hover:bg-red-100 transition-colors cursor-pointer"
                      aria-label={`Remove option group ${optionLabel}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove group
                    </button>
                  </div>
                </div>

                {!isActive && (
                  <p className="text-[11.5px] text-amber-800 leading-relaxed">
                    This option group is inactive: customers won&rsquo;t see it or have to choose
                    it. Its values and combinations remain saved for when you reactivate it.
                  </p>
                )}

                <div className="space-y-2">
                  {option.values.map((value, valueIndex) => (
                    <div
                      key={value.id ?? `value-${optionIndex}-${valueIndex}`}
                      className="flex flex-wrap sm:flex-nowrap items-center gap-2"
                    >
                      {colorOption && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <input
                            type="color"
                            value={swatchHexForValue(value.value, value.color_hex) || '#111827'}
                            onChange={(event) =>
                              updateValue(optionIndex, valueIndex, {
                                color_hex: event.target.value,
                              })
                            }
                            aria-label={`Colour swatch for ${
                              value.value || `value ${valueIndex + 1}`
                            }`}
                            className="w-10 h-10 rounded-lg border border-border-subtle bg-white p-1 cursor-pointer"
                          />
                          <input
                            type="text"
                            value={value.color_hex}
                            onChange={(event) =>
                              updateValue(optionIndex, valueIndex, {
                                color_hex: event.target.value,
                              })
                            }
                            placeholder="#111827"
                            aria-label={`Hex colour for ${
                              value.value || `value ${valueIndex + 1}`
                            }`}
                            className="w-[92px] h-10 px-2 rounded-lg border border-border-subtle bg-white text-[12px] font-mono text-text-primary focus:outline-none focus:border-royal_purple"
                          />
                        </div>
                      )}
                      <input
                        type="text"
                        value={value.value}
                        onChange={(event) =>
                          updateValue(optionIndex, valueIndex, {
                            value: event.target.value,
                          })
                        }
                        placeholder={
                          suggestion?.values[valueIndex]?.value ||
                          (colorOption ? 'e.g. Black' : 'e.g. 128GB')
                        }
                        aria-label={`${option.name || `Option ${optionIndex + 1}`} value ${
                          valueIndex + 1
                        }`}
                        className={`${inputClass} flex-1 min-w-[140px]`}
                      />
                      <button
                        type="button"
                        onClick={() => removeValue(optionIndex, valueIndex)}
                        disabled={option.values.length <= 1}
                        aria-label={`Remove value ${value.value || valueIndex + 1} from ${
                          option.name || `option ${optionIndex + 1}`
                        }`}
                        title={
                          option.values.length <= 1
                            ? 'An option needs at least one value'
                            : 'Remove value'
                        }
                        className="h-10 w-10 shrink-0 rounded-lg border border-border-subtle bg-white text-text-secondary hover:text-red-700 hover:border-red-200 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => addValue(optionIndex)}
                  className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-royal_purple hover:underline cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add value
                </button>
              </div>
            );
          })}

          <button
            type="button"
            onClick={addOption}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-border-subtle bg-white text-[13px] font-semibold text-text-primary hover:border-royal_purple/50 hover:text-royal_purple transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add another option group
          </button>
        </div>
      )}

      {options.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 className="text-[14px] font-semibold text-text-primary">
                Variation combinations ({variants.length})
              </h3>
              <p className="text-[11.5px] text-text-secondary">
                Each combination a customer can choose. SKU is optional. Leave price blank to
                inherit the product price; leave stock blank to use the shared product stock.
                Inactive options are hidden from customers; their saved combinations stay here so
                you can reactivate them later.
              </p>
            </div>
          </div>

          {variants.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border-subtle p-4 text-[12.5px] text-text-secondary">
              Complete every option name and value above to generate variation combinations.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border-subtle">
              <table className="w-full text-left text-[12.5px] min-w-[720px]">
                <thead className="bg-background-lavender text-[11px] uppercase tracking-[0.06em] text-text-secondary">
                  <tr>
                    <th className="px-3 py-2.5 font-semibold">Combination</th>
                    <th className="px-3 py-2.5 font-semibold">SKU (optional)</th>
                    <th className="px-3 py-2.5 font-semibold">Price override (₦)</th>
                    <th className="px-3 py-2.5 font-semibold">Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle bg-white">
                  {variants.map((variant, variantIndex) => {
                    const label = variant.option_values
                      .map((pair) => `${pair.option_name}: ${pair.value}`)
                      .join(' · ');
                    return (
                      <tr key={variant.id ?? `variant-${variantIndex}`}>
                        <td className="px-3 py-2.5 align-middle">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {variant.option_values.map((pair, pairIndex) => {
                              const hex = valueHexFor(options, pair.option_name, pair.value);
                              return (
                                <span
                                  key={`${pair.option_name}-${pairIndex}`}
                                  className="inline-flex items-center gap-1 rounded-md bg-background-lavender px-1.5 py-0.5 text-[11.5px] font-medium text-text-primary"
                                >
                                  {hex && (
                                    <span
                                      className="w-3 h-3 rounded-full border border-black/10"
                                      style={{ backgroundColor: hex }}
                                    />
                                  )}
                                  {pair.value}
                                </span>
                              );
                            })}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="text"
                            value={variant.sku}
                            onChange={(event) =>
                              updateVariant(variantIndex, { sku: event.target.value })
                            }
                            placeholder="Optional SKU"
                            aria-label={`Variation SKU ${label}`}
                            className="w-full h-9 px-2.5 rounded-lg border border-border-subtle bg-white text-[12.5px] focus:outline-none focus:border-royal_purple"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={variant.price}
                            onChange={(event) =>
                              updateVariant(variantIndex, { price: event.target.value })
                            }
                            placeholder={pricePlaceholder}
                            aria-label={`Variation price ${label}`}
                            className="w-full h-9 px-2.5 rounded-lg border border-border-subtle bg-white text-[12.5px] focus:outline-none focus:border-royal_purple"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={variant.stock}
                            onChange={(event) =>
                              updateVariant(variantIndex, { stock: event.target.value })
                            }
                            placeholder={stockPlaceholder}
                            aria-label={`Variation stock ${label}`}
                            className="w-full h-9 px-2.5 rounded-lg border border-border-subtle bg-white text-[12.5px] focus:outline-none focus:border-royal_purple"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-[11.5px] text-text-secondary leading-relaxed">
            Use stock 0 to mark a specific combination unavailable without affecting other
            combinations. Changing an option name or value regenerates combinations; unchanged
            combinations keep their IDs, SKUs, prices and stock values.
          </p>
        </div>
      )}
    </div>
  );
}
