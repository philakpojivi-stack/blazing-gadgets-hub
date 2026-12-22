'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { Heart, Plus, ShoppingCart, Star } from 'lucide-react';
import type { Product } from '@/types';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/hooks/useWishlist';
import { getCategoryIcon } from '@/components/storefront/CategoryIcon';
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
}

const AVAILABILITY_BADGE: Record<string, string> = {
  in_stock: 'bg-emerald-50 text-emerald-700 border-emerald-100',
  supplier_available: 'bg-champagne_gold-soft text-[#6B5210] border-champagne_gold/30',
  out_of_stock: 'bg-[#1F1B24] text-white border-transparent',
};

const AVAILABILITY_TEXT: Record<string, string> = {
  in_stock: 'text-[#2F7A45]',
  supplier_available: 'text-[#8A6B17]',
  out_of_stock: 'text-text-secondary',
};

const AVAILABILITY_DOT: Record<string, string> = {
  in_stock: 'bg-[#2F7A45]',
  supplier_available: 'bg-champagne_gold',
  out_of_stock: 'bg-neutral-400',
};

export function ProductCard({
  product,
  index = 0,
  currencySymbol = '₦',
  currencyCode = 'NGN',
  priority = false,
}: ProductCardProps) {
  const { addItem } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const [imageError, setImageError] = useState(false);
  const reduceMotion = useReducedMotion();

  const image = product.images?.[0]?.image_url || null;
  const effectivePrice = getEffectivePrice(product);
  const onSale = isSaleActive(product);
  const discount = onSale ? getDiscountPercentage(product.price, product.sale_price) : 0;
  const availability = getAvailabilityInfo(product);
  const canBuy = availability.purchasable;
  const wishlisted = isWishlisted(product.id);
  const FallbackIcon = getCategoryIcon(product.category?.slug || '');

  const handleAddToCart = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!canBuy) return;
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
  };

  return (
    <motion.article
      initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{
        duration: 0.45,
        delay: reduceMotion ? 0 : Math.min(index, 7) * 0.055,
        ease: [0.22, 1, 0.36, 1],
      }}
      whileHover={reduceMotion ? undefined : { y: -6 }}
      className="product-card group relative flex h-full flex-col overflow-hidden rounded-2xl border border-[#EAE2F4] bg-white shadow-[0_2px_10px_-4px_rgba(31,27,36,0.08)] transition-[box-shadow,border-color] duration-300 hover:border-royal_purple/30 hover:shadow-[0_26px_50px_-22px_rgba(91,46,145,0.42)]"
    >
      {/* Image area */}
      <div className="relative aspect-square overflow-hidden bg-[#F6F2FB]">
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
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
              priority={priority}
              onError={() => setImageError(true)}
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[radial-gradient(circle_at_28%_18%,#F0E6FF,transparent_58%),linear-gradient(135deg,#FBF9FE,#ECE3F8)] text-royal_purple">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white shadow-[0_16px_28px_-16px_rgba(91,46,145,0.55)] ring-1 ring-royal_purple/10 transition-transform duration-500 [transform:rotate(-6deg)] group-hover:rotate-0 sm:h-16 sm:w-16">
                <FallbackIcon className="h-7 w-7 sm:h-8 sm:w-8" />
              </span>
              <span className="text-[10.5px] font-semibold tracking-wide text-text-secondary sm:text-[11px]">
                Photo coming soon
              </span>
            </div>
          )}

          <span
            aria-hidden="true"
            className="product-card-shine pointer-events-none absolute inset-0 z-[1] overflow-hidden"
          />

          {/* Badges */}
          <div className="pointer-events-none absolute left-2.5 top-2.5 z-[2] flex flex-col items-start gap-1.5 sm:left-3 sm:top-3">
            {discount > 0 && (
              <span className="rounded-full bg-royal_purple px-2.5 py-1 text-[10.5px] font-bold leading-none text-white shadow-[0_6px_14px_-6px_rgba(91,46,145,0.9)]">
                -{discount}%
              </span>
            )}
            {availability.status !== 'in_stock' && (
              <span
                className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold leading-none backdrop-blur-sm ${
                  AVAILABILITY_BADGE[availability.status]
                }`}
              >
                {availability.shortLabel}
              </span>
            )}
          </div>

          {availability.status === 'out_of_stock' && (
            <div className="absolute inset-0 z-[2] flex items-center justify-center bg-white/45 backdrop-blur-[1px]">
              <span className="rounded-full bg-[#1F1B24]/90 px-3.5 py-1.5 text-[11px] font-semibold text-white shadow-lg">
                Out of stock
              </span>
            </div>
          )}
        </Link>

        <button
          type="button"
          aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
          aria-pressed={wishlisted}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            void toggleWishlist(product.id, product.title);
          }}
          className="absolute right-2.5 top-2.5 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-white/80 bg-white/95 text-text-secondary shadow-[0_8px_18px_-10px_rgba(31,27,36,0.5)] backdrop-blur transition-all hover:scale-105 hover:text-royal_purple sm:right-3 sm:top-3 cursor-pointer"
        >
          <Heart
            className={`h-4 w-4 transition-colors ${
              wishlisted ? 'fill-royal_purple text-royal_purple' : ''
            }`}
          />
        </button>
      </div>

      {/* Details */}
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="truncate text-[9.5px] font-bold uppercase tracking-[0.14em] text-royal_purple/75 sm:text-[10px]">
            {product.brand || product.category?.name || 'Gadget'}
          </span>
          {(product.review_count ?? 0) > 0 ? (
            <span className="inline-flex shrink-0 items-center gap-0.5 text-[10.5px] font-semibold text-text-secondary">
              <Star className="h-3 w-3 fill-champagne_gold text-champagne_gold" />
              {(product.avg_rating ?? 0).toFixed(1)}
              <span className="font-normal">({product.review_count})</span>
            </span>
          ) : (
            <span
              className={`inline-flex shrink-0 items-center gap-1 text-[10px] font-medium ${
                AVAILABILITY_TEXT[availability.status] || 'text-text-secondary'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  AVAILABILITY_DOT[availability.status] || 'bg-neutral-400'
                }`}
              />
              {availability.shortLabel}
            </span>
          )}
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="line-clamp-2 min-h-[2.55em] font-display text-[13.5px] font-bold leading-snug text-text-primary transition-colors hover:text-royal_purple sm:text-[15px]"
        >
          {product.title}
        </Link>

        <div className="mt-auto flex items-end justify-between gap-1.5 pt-3 sm:gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
              <p className="font-display text-[15px] font-extrabold leading-none tracking-tight text-text-primary sm:text-[18px]">
                {formatCurrency(effectivePrice, currencySymbol, currencyCode)}
              </p>
              {onSale && discount > 0 && (
                <span className="rounded-md bg-champagne_gold-soft px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#7C6116]">
                  -{discount}%
                </span>
              )}
            </div>
            {onSale && (
              <p className="mt-1 text-[11px] text-text-secondary line-through sm:text-[11.5px]">
                {formatCurrency(product.price, currencySymbol, currencyCode)}
              </p>
            )}
          </div>

          <motion.button
            type="button"
            whileTap={reduceMotion ? undefined : { scale: 0.92 }}
            onClick={handleAddToCart}
            disabled={!canBuy}
            aria-label={canBuy ? `Add ${product.title} to cart` : `${product.title} is out of stock`}
            title={canBuy ? 'Add to cart' : 'Out of stock'}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-royal_purple to-[#733CB6] text-white shadow-[0_12px_22px_-10px_rgba(91,46,145,0.9)] transition-all hover:scale-105 hover:from-royal_purple-hover hover:to-royal_purple active:scale-95 disabled:cursor-not-allowed disabled:from-neutral-300 disabled:to-neutral-300 disabled:text-neutral-500 disabled:shadow-none cursor-pointer sm:h-10 sm:w-10"
          >
            {canBuy ? (
              <Plus className="h-[18px] w-[18px]" strokeWidth={2.6} />
            ) : (
              <ShoppingCart className="h-4 w-4" />
            )}
          </motion.button>
        </div>
      </div>
    </motion.article>
  );
}
