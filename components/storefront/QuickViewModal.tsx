'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ImageIcon } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';
import {
  formatCurrency,
  getAvailabilityInfo,
  getDiscountPercentage,
  getEffectivePrice,
  isSaleActive,
} from '@/lib/utils';
import type { Product } from '@/types';

interface QuickViewModalProps {
  product: Product | null;
  onClose: () => void;
  currencySymbol?: string;
  currencyCode?: string;
}

export function QuickViewModal({
  product,
  onClose,
  currencySymbol = '₦',
  currencyCode = 'NGN',
}: QuickViewModalProps) {
  const { addItem } = useCart();
  const { showToast } = useToast();
  const [variantSelections, setVariantSelections] = useState<Record<string, string>>({});

  if (!product) return null;

  const primaryImage = product.images?.[0]?.image_url || null;
  const effectivePrice = getEffectivePrice(product);
  const saleActive = isSaleActive(product);
  const discount = saleActive ? getDiscountPercentage(product.price, product.sale_price) : 0;
  const availability = getAvailabilityInfo(product);
  const canBuy = availability.purchasable;

  const options = product.options ?? [];
  const variants = product.variants ?? [];

  // Find the matching variant for the selected option values (if variants exist).
  const selectedVariant =
    variants.length > 0 && options.length > 0
      ? variants.find((v) =>
          options.every((opt) => {
            const chosen = variantSelections[opt.name];
            if (!chosen) return false;
            return v.option_values?.some(
              (ov) => ov.option_name === opt.name && ov.value === chosen
            );
          })
        ) || null
      : null;

  const allOptionsChosen =
    options.length === 0 || options.every((opt) => Boolean(variantSelections[opt.name]));

  const displayPrice =
    selectedVariant?.price !== null && selectedVariant?.price !== undefined
      ? Number(selectedVariant.price)
      : effectivePrice;

  const maxStock =
    product.availability_status === 'supplier_available'
      ? 50
      : product.track_inventory
      ? Math.max(1, selectedVariant?.stock_quantity ?? product.stock_quantity ?? 1)
      : 99;

  const handleAdd = () => {
    if (!canBuy) return;
    if (options.length > 0 && !allOptionsChosen) {
      showToast('Please select all product options first.', 'error');
      return;
    }
    if (variants.length > 0 && variants.some((v) => v.option_values?.length) && !selectedVariant) {
      showToast('That combination is not available. Please choose another option.', 'error');
      return;
    }
    const variantLabel =
      Object.keys(variantSelections).length > 0
        ? Object.entries(variantSelections)
            .map(([k, v]) => `${k}: ${v}`)
            .join(' · ')
        : undefined;

    addItem({
      productId: product.id,
      variantId: selectedVariant?.id ?? null,
      slug: product.slug,
      title: product.title,
      image: primaryImage || '',
      price: displayPrice,
      originalPrice: saleActive ? product.price : null,
      quantity: 1,
      maxStock,
      variantLabel,
      variantInfo: Object.keys(variantSelections).length > 0 ? { ...variantSelections } : undefined,
    });
    showToast(`Added "${product.title}" to cart`, 'success');
    onClose();
  };

  return (
    <Modal isOpen={Boolean(product)} onClose={onClose} maxWidthClass="max-w-3xl">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="relative aspect-square rounded-xl overflow-hidden bg-soft_lavender_grey flex items-center justify-center">
          {primaryImage ? (
            <Image
              src={primaryImage}
              alt={product.title}
              fill
              sizes="(max-width: 768px) 100vw, 400px"
              className="object-cover"
            />
          ) : (
            <ImageIcon className="w-10 h-10 text-text-secondary/40" />
          )}
        </div>

        <div className="flex flex-col justify-between gap-6">
          <div className="space-y-3">
            {(product.brand || product.category?.name) && (
              <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-royal_purple">
                {product.brand || product.category?.name}
              </p>
            )}
            <h2 className="font-display font-extrabold text-[24px] text-text-primary leading-tight">
              {product.title}
            </h2>

            <div className="flex items-baseline gap-3">
              <span className="text-[22px] font-bold text-text-primary">
                {formatCurrency(displayPrice, currencySymbol, currencyCode)}
              </span>
              {saleActive && (
                <>
                  <span className="text-[15px] text-text-secondary line-through">
                    {formatCurrency(product.price, currencySymbol, currencyCode)}
                  </span>
                  {discount > 0 && (
                    <span className="text-[12px] font-bold text-royal_purple">-{discount}%</span>
                  )}
                </>
              )}
            </div>

            <p
              className={`inline-flex items-center gap-1.5 text-[12px] font-semibold ${
                availability.status === 'in_stock'
                  ? 'text-emerald-700'
                  : availability.status === 'supplier_available'
                  ? 'text-amber-700'
                  : 'text-text-secondary'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-current" />
              {availability.label}
            </p>

            {product.short_description && (
              <p className="text-[14px] text-text-secondary leading-relaxed">
                {product.short_description}
              </p>
            )}

            {options.map((opt) => (
              <div key={opt.id} className="pt-1">
                <p className="text-[12px] font-semibold uppercase tracking-wide text-text-secondary mb-2">
                  {opt.name}
                </p>
                <div className="flex flex-wrap gap-2">
                  {(opt.values ?? []).map((val) => {
                    const selected = variantSelections[opt.name] === val.value;
                    return (
                      <button
                        key={val.id}
                        type="button"
                        onClick={() =>
                          setVariantSelections((prev) => ({ ...prev, [opt.name]: val.value }))
                        }
                        className={`px-3.5 py-1.5 rounded-lg text-[13px] font-medium border transition-colors cursor-pointer ${
                          selected
                            ? 'border-royal_purple bg-royal_purple text-white'
                            : 'border-border-subtle bg-white text-text-primary hover:border-royal_purple/40'
                        }`}
                      >
                        {val.value}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3 pt-4 border-t border-border-subtle">
            <Button
              variant="primary"
              size="lg"
              disabled={!canBuy}
              onClick={handleAdd}
              className="w-full"
            >
              {!canBuy ? 'Out of Stock' : `Add to Cart · ${formatCurrency(displayPrice, currencySymbol, currencyCode)}`}
            </Button>
            <Link
              href={`/products/${product.slug}`}
              onClick={onClose}
              className="block text-center text-[14px] font-semibold text-royal_purple hover:underline"
            >
              View Full Details →
            </Link>
          </div>
        </div>
      </div>
    </Modal>
  );
}
