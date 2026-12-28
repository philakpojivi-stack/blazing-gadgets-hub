'use client';

import React from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import Link from 'next/link';
import { ImageIcon } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { VariantSelector } from '@/components/storefront/VariantSelector';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/context/ToastContext';
import { useProductVariant } from '@/hooks/useProductVariant';
import { formatCurrency } from '@/lib/utils';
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
  if (!product) return null;
  if (typeof document === 'undefined') return null;
  return createPortal(
    <QuickViewContent
      product={product}
      onClose={onClose}
      currencySymbol={currencySymbol}
      currencyCode={currencyCode}
    />,
    document.body
  );
}

function QuickViewContent({
  product,
  onClose,
  currencySymbol,
  currencyCode,
}: {
  product: Product;
  onClose: () => void;
  currencySymbol: string;
  currencyCode: string;
}) {
  const { addItem } = useCart();
  const { showToast } = useToast();
  const {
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
    variantLabel,
    variantInfo,
  } = useProductVariant(product);

  const primaryImage = product.images?.[0]?.image_url || null;
  const productPurchasable = availability.purchasable;

  const handleAdd = () => {
    if (!productPurchasable) return;
    if (!selectionValid) {
      showToast(
        allSelected
          ? 'That option combination is not available. Please choose a different option.'
          : `Please select ${remainingOptionNames.join(', ')} first.`,
        'error'
      );
      return;
    }

    addItem({
      productId: product.id,
      variantId: selectedVariant?.id ?? null,
      slug: product.slug,
      title: product.title,
      image: primaryImage || '',
      price,
      originalPrice:
        compareAtPrice !== null && compareAtPrice > price ? compareAtPrice : null,
      quantity: 1,
      maxStock,
      variantLabel,
      variantInfo,
      categorySlug: product.category?.slug ?? null,
      categoryName: product.category?.name ?? null,
    });
    showToast(
      variantLabel
        ? `Added "${product.title}" (${variantLabel}) to cart`
        : `Added "${product.title}" to cart`,
      'success'
    );
    onClose();
  };

  return (
    <Modal isOpen onClose={onClose} maxWidthClass="max-w-3xl">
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
                {formatCurrency(price, currencySymbol, currencyCode)}
              </span>
              {compareAtPrice !== null && compareAtPrice > price && (
                <>
                  <span className="text-[15px] text-text-secondary line-through">
                    {formatCurrency(compareAtPrice, currencySymbol, currencyCode)}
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

            {hasChoices && (
              <div className="rounded-xl border border-border-subtle bg-[#FAF8FD] p-3.5">
                <VariantSelector
                  product={product}
                  options={options}
                  variants={variants}
                  selections={selections}
                  onSelectionsChange={onSelectionsChange}
                  remainingOptionNames={remainingOptionNames}
                  allSelected={allSelected}
                  selectionValid={selectionValid}
                  selectedVariant={selectedVariant}
                  compact
                />
              </div>
            )}
          </div>

          <div className="space-y-3 pt-4 border-t border-border-subtle">
            <Button
              variant="primary"
              size="lg"
              disabled={!productPurchasable}
              onClick={handleAdd}
              className="w-full"
            >
              {!productPurchasable
                ? 'Out of Stock'
                : !selectionValid
                ? allSelected
                  ? 'Combination unavailable'
                  : 'Select options'
                : `Add to Cart · ${formatCurrency(price, currencySymbol, currencyCode)}`}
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
