'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { Check, Heart, Plus, ShoppingCart, Star } from 'lucide-react';
import type { Product } from '@/types';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/hooks/useWishlist';
import { getCategoryIcon } from '@/components/storefront/CategoryIcon';
import { QuickViewModal } from '@/components/storefront/QuickViewModal';
import { hasVariantChoices } from '@/lib/product-variations';
import {
  formatCurrency,
  getAvailabilityInfo,
  getDiscountPercentage,
  getEffectivePrice,
  isSaleActive,
} from '@/lib/utils';

interface ProductCardProps {
  product: Product;
  index?: number;
  currencySymbol?: string;
  currencyCode?: string;
  priority?: boolean;
  /** `rail` renders a fixed-width card for horizontal scroll-snap rails. */
  variant?: 'grid' | 'rail';
}

const AVAILABILITY_TEXT: Record<string, string> = {
  in_stock: 'text-[#2F7A45]',
  supplier_available: 'text-[#8A6B17]',
  out_of_stock: 'text-ink-500',
};

const AVAILABILITY_DOT: Record<string, string> = {
  in_stock: 'bg-[#2F7A45]',
  supplier_available: 'bg-champagne_gold',
  out_of_stock: 'bg-ink-300',
};

export function ProductCard({
  product,
  index = 0,
  currencySymbol = '₦',
  currencyCode = 'NGN',
  priority = false,
  variant = 'grid',
}: ProductCardProps) {
  const { addItem } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const [imageError, setImageError] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!justAdded) return;
    const timer = setTimeout(() => setJustAdded(false), 1200);
    return () => clearTimeout(timer);
  }, [justAdded]);

  const image = product.images?.[0]?.image_url || null;
  const effectivePrice = getEffectivePrice(product);
  const onSale = isSaleActive(product);
  const discount = onSale ? getDiscountPercentage(product.price, product.sale_price) : 0;
  const availability = getAvailabilityInfo(product);
  const canBuy = availability.purchasable;
  const hasChoices = hasVariantChoices(product);
  const wishlisted = isWishlisted(product.id);
  const FallbackIcon = getCategoryIcon(product.category?.slug || '');

  const ageDays = (Date.now() - new Date(product.created_at).getTime()) / 86_400_000;
  const isNew = ageDays <= 21 && discount === 0;

  const handleAddToCart = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!canBuy) return;
    if (hasChoices) {
      // Products with options need a real choice before they can enter a cart.
      setQuickViewOpen(true);
      return;
    }
    addItem({
      productId: product.id,
      variantId: null,
      slug: product.slug,
      title: product.title,
      image: image || '',
      price: effectivePrice,
      originalPrice: onSale ? product.price : null,
      quantity: 1,
      maxStock:
        product.availability_status === 'supplier_available'
          ? 50
          : Math.max(1, product.stock_quantity || 1),
    });
    setJustAdded(true);
  };

  const isRail = variant === 'rail';

  return (
    <motion.article
      initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-30px' }}
      transition={{
        duration: 0.42,
        delay: reduceMotion ? 0 : Math.min(index, 7) * 0.045,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={`group product-card relative flex h-full flex-col rounded-xl border border-ink-100 bg-white p-2.5 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-[0_26px_50px_-22px_rgba(91,46,145,0.42)] sm:p-3 ${
        isRail ? 'w-[164px] sm:w-[190px]' : ''
      }`}
    >
      {/* ---------- Media ---------- */}
      <div className="relative mb-2.5 aspect-square w-full overflow-hidden rounded-lg bg-[#F4F1F8]">
        <Link
          href={`/products/${product.slug}`}
          className="absolute inset-0 block"
          aria-label={product.title}
        >
          {image && !imageError ? (
            <Image
              src={image}
              alt={product.images?.[0]?.alt_text || product.title}
              fill
              sizes={isRail ? '190px' : '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw'}
              className="bg-media-zoom object-contain p-2.5 sm:p-3"
              priority={priority}
              onError={() => setImageError(true)}
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[radial-gradient(circle_at_28%_18%,#FFFFFF,transparent_58%),linear-gradient(140deg,#FBF9FE,#ECE3F8)] text-ink-400">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-brand-600 shadow-sm ring-1 ring-ink-100 transition-transform duration-500 group-hover:scale-105 sm:h-14 sm:w-14">
                <FallbackIcon className="h-6 w-6 sm:h-7 sm:w-7" />
              </span>
              <span className="text-[10px] font-medium tracking-wide text-ink-400">
                Photo coming soon
              </span>
            </div>
          )}
        </Link>

        {/* Badges (top-left) */}
        <div className="pointer-events-none absolute left-2 top-2 z-[2] flex flex-col items-start gap-1">
          {product.is_featured && (
            <span className="inline-flex items-center gap-1 rounded-md bg-champagne_gold px-1.5 py-1 text-[10px] font-bold uppercase leading-none tracking-wide text-ink-900 shadow-sm">
              <Star className="h-2.5 w-2.5 fill-ink-900" />
              Featured
            </span>
          )}
          {discount > 0 && (
            <span className="rounded-md bg-brand-600 px-1.5 py-1 text-[10.5px] font-bold leading-none text-white shadow-sm">
              -{discount}%
            </span>
          )}
          {isNew && (!product.condition || product.condition === 'new') && (
            <span className="rounded-md bg-ink-900 px-1.5 py-1 text-[10px] font-bold uppercase leading-none tracking-wide text-white">
              New
            </span>
          )}
          {product.condition === 'used' && (
            <span className="rounded-md bg-amber-600 px-1.5 py-1 text-[10px] font-bold uppercase leading-none tracking-wide text-white shadow-sm">
              Used
            </span>
          )}
          {product.condition === 'refurbished' && (
            <span className="rounded-md bg-teal-700 px-1.5 py-1 text-[10px] font-bold uppercase leading-none tracking-wide text-white shadow-sm">
              Refurbished
            </span>
          )}
          {product.is_international && (
            <span className="rounded-md bg-sky-700 px-1.5 py-1 text-[10px] font-bold uppercase leading-none tracking-wide text-white shadow-sm">
              Global · 7–14d
            </span>
          )}
          {availability.status !== 'in_stock' && (
            <span className="rounded-md bg-white/95 px-1.5 py-1 text-[10px] font-semibold leading-none text-ink-700 shadow-sm ring-1 ring-ink-100 backdrop-blur">
              {availability.shortLabel}
            </span>
          )}
        </div>

        {/* Wishlist (top-right) */}
        <button
          type="button"
          aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
          aria-pressed={wishlisted}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            void toggleWishlist(product.id, product.title);
          }}
          className="absolute right-2 top-2 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-ink-500 shadow-sm ring-1 ring-ink-100 backdrop-blur transition-all duration-200 hover:scale-105 hover:text-brand-600 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
        >
          <Heart className={`h-[15px] w-[15px] transition-colors ${wishlisted ? 'fill-brand-600 text-brand-600' : ''}`} />
        </button>

        {availability.status === 'out_of_stock' && (
          <div className="absolute inset-0 z-[1] flex items-center justify-center bg-white/55 backdrop-blur-[1px]">
            <span className="rounded-full bg-ink-900/90 px-3 py-1.5 text-[11px] font-semibold text-white">
              Out of stock
            </span>
          </div>
        )}
      </div>

      {/* ---------- Details ---------- */}
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="truncate text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-400">
            {product.brand || product.category?.name || 'Gadget'}
          </span>
          {(product.review_count ?? 0) > 0 ? (
            <span className="inline-flex shrink-0 items-center gap-0.5 text-[10.5px] font-semibold text-ink-600">
              <Star className="h-3 w-3 fill-champagne_gold text-champagne_gold" />
              {(product.avg_rating ?? 0).toFixed(1)}
              <span className="font-normal text-ink-400">({product.review_count})</span>
            </span>
          ) : (
            <span
              className={`inline-flex shrink-0 items-center gap-1 text-[10px] font-medium ${
                AVAILABILITY_TEXT[availability.status] || 'text-ink-500'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  AVAILABILITY_DOT[availability.status] || 'bg-ink-300'
                }`}
              />
              {availability.shortLabel}
            </span>
          )}
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="line-clamp-2 min-h-[2.5rem] text-[12.5px] font-medium leading-snug text-ink-900 transition-colors duration-200 hover:text-brand-600 sm:text-[13.5px]"
        >
          {product.title}
        </Link>

        <div className="mt-auto flex items-end justify-between gap-2 pt-2.5">
          <div className="min-w-0">
            <p className="font-display text-[15px] font-bold leading-none tracking-tight text-ink-900 sm:text-[17px]">
              {formatCurrency(effectivePrice, currencySymbol, currencyCode)}
            </p>
            {onSale && (
              <p className="mt-1 text-[11px] leading-none text-ink-400 line-through">
                {formatCurrency(product.price, currencySymbol, currencyCode)}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleAddToCart}
            disabled={!canBuy}
            aria-label={
              canBuy
                ? hasChoices
                  ? `Choose options for ${product.title}`
                  : `Add ${product.title} to cart`
                : `${product.title} is out of stock`
            }
            title={canBuy ? (hasChoices ? 'Choose options' : 'Add to cart') : 'Out of stock'}
            className={`btn-glow ripple-effect inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white shadow-sm transition-all duration-200 hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:bg-ink-200 disabled:text-ink-400 disabled:shadow-none sm:h-9 sm:w-9 ${
              justAdded ? 'bg-[#2F7A45]' : 'bg-brand-600 hover:bg-brand-700'
            }`}
          >
            {justAdded ? (
              <Check className="h-4 w-4" strokeWidth={2.6} />
            ) : canBuy ? (
              <Plus className="h-4 w-4" strokeWidth={2.6} />
            ) : (
              <ShoppingCart className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {quickViewOpen && (
        <QuickViewModal
          product={product}
          onClose={() => setQuickViewOpen(false)}
          currencySymbol={currencySymbol}
          currencyCode={currencyCode}
        />
      )}
    </motion.article>
  );
}
