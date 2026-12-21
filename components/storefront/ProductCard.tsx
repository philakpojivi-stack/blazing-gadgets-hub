'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import { Heart, ImageIcon, ShoppingCart } from 'lucide-react';
import type { Product } from '@/types';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/hooks/useWishlist';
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

const AVAILABILITY_STYLES: Record<string, string> = {
  in_stock: 'bg-emerald-50 text-emerald-700',
  supplier_available: 'bg-amber-50 text-amber-700',
  out_of_stock: 'bg-neutral-100 text-neutral-600',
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

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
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
        delay: reduceMotion ? 0 : Math.min(index, 7) * 0.06,
        ease: [0.22, 1, 0.36, 1],
      }}
      whileHover={reduceMotion ? undefined : { y: -5 }}
      className="group flex flex-col rounded-2xl border border-border-subtle bg-white overflow-hidden hover:shadow-card-hover hover:border-royal_purple/20 transition-[box-shadow,border-color] duration-200"
    >
      <Link
        href={`/products/${product.slug}`}
        className="relative block aspect-[4/3] bg-soft_lavender_grey overflow-hidden"
        aria-label={product.title}
      >
        {image && !imageError ? (
          <Image
            src={image}
            alt={product.images?.[0]?.alt_text || product.title}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
            priority={priority}
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-text-secondary/70 gap-2">
            <ImageIcon className="w-8 h-8 stroke-[1.5]" />
            <span className="text-[12px] font-medium">Image coming soon</span>
          </div>
        )}

        <div className="absolute left-3 top-3 flex flex-col gap-1.5 items-start">
          {discount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-royal_purple text-white text-[11px] font-semibold">
              -{discount}%
            </span>
          )}
          {availability.status !== 'in_stock' && (
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${AVAILABILITY_STYLES[availability.status]}`}
            >
              {availability.shortLabel}
            </span>
          )}
        </div>

        <button
          type="button"
          aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            void toggleWishlist(product.id, product.title);
          }}
          className="absolute right-3 top-3 w-9 h-9 rounded-full bg-white/95 border border-border-subtle flex items-center justify-center text-text-secondary hover:text-royal_purple transition-colors cursor-pointer"
        >
          <Heart className={`w-4 h-4 ${wishlisted ? 'fill-royal_purple text-royal_purple' : ''}`} />
        </button>
      </Link>

      <div className="flex flex-col flex-1 p-4">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-[11px] uppercase tracking-wide text-text-secondary truncate">
            {product.brand || product.category?.name || 'Gadget'}
          </span>
          {(product.review_count ?? 0) > 0 && (
            <span className="text-[11px] text-text-secondary shrink-0">
              ★ {(product.avg_rating ?? 0).toFixed(1)} ({product.review_count})
            </span>
          )}
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="font-display text-[16px] leading-snug font-bold text-text-primary hover:text-royal_purple transition-colors line-clamp-2 mb-2"
        >
          {product.title}
        </Link>

        <div className="mt-auto pt-2 flex items-end justify-between gap-2">
          <div>
            <p className="text-[17px] font-bold text-text-primary leading-tight">
              {formatCurrency(effectivePrice, currencySymbol, currencyCode)}
            </p>
            {onSale && (
              <p className="text-[12px] text-text-secondary line-through">
                {formatCurrency(product.price, currencySymbol, currencyCode)}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleAddToCart}
            disabled={!canBuy}
            aria-label={canBuy ? `Add ${product.title} to cart` : `${product.title} is out of stock`}
            className="shrink-0 inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-soft_lavender_grey text-royal_purple text-[12px] font-semibold hover:bg-royal_purple hover:text-white transition-colors disabled:opacity-40 disabled:hover:bg-soft_lavender_grey disabled:hover:text-royal_purple disabled:cursor-not-allowed cursor-pointer"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            {canBuy ? 'Add' : 'Sold out'}
          </button>
        </div>
      </div>
    </motion.article>
  );
}
