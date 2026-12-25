'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, ShoppingCart, Star } from 'lucide-react';
import type { Product } from '@/types';
import { useCart } from '@/context/CartContext';
import { getCategoryIcon } from '@/components/storefront/CategoryIcon';
import { hasVariantChoices } from '@/lib/product-variations';
import {
  formatCurrency,
  getAvailabilityInfo,
  getDiscountPercentage,
  getEffectivePrice,
  isSaleActive,
} from '@/lib/utils';

interface FeaturedBentoProps {
  products: Product[];
  currencySymbol?: string;
  currencyCode?: string;
}

/**
 * Two large feature tiles that sit directly under the hero — the same
 * "bento" rhythm as Correct Gadgets' hero grid: a white tile + a soft grey
 * tile, big product shot, title, price with strikethrough and a quick add.
 */
export function FeaturedBento({
  products,
  currencySymbol = '₦',
  currencyCode = 'NGN',
}: FeaturedBentoProps) {
  const reduceMotion = useReducedMotion();
  const items = products.slice(0, 2);
  if (items.length === 0) return null;

  return (
    <section className="mx-auto max-w-container px-4 pt-3 sm:px-6 sm:pt-4 lg:px-10">
      <div className="grid gap-3 md:grid-cols-2 md:gap-4">
        {items.map((product, idx) => (
          <BentoTile
            key={product.id}
            product={product}
            index={idx}
            currencySymbol={currencySymbol}
            currencyCode={currencyCode}
            reduceMotion={Boolean(reduceMotion)}
          />
        ))}
      </div>
    </section>
  );
}

function BentoTile({
  product,
  index,
  currencySymbol,
  currencyCode,
  reduceMotion,
}: {
  product: Product;
  index: number;
  currencySymbol: string;
  currencyCode: string;
  reduceMotion: boolean;
}) {
  const { addItem } = useCart();
  const router = useRouter();
  const [imageError, setImageError] = useState(false);
  const hasChoices = hasVariantChoices(product);
  const image = product.images?.[0]?.image_url || null;
  const effectivePrice = getEffectivePrice(product);
  const onSale = isSaleActive(product);
  const discount = onSale ? getDiscountPercentage(product.price, product.sale_price) : 0;
  const availability = getAvailabilityInfo(product);
  const FallbackIcon = getCategoryIcon(product.category?.slug || '');
  const grey = index % 2 === 1;

  return (
    <motion.article
      initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.5, delay: reduceMotion ? 0 : index * 0.08, ease: [0.22, 1, 0.36, 1] }}
      className={`group relative overflow-hidden rounded-2xl ring-1 transition-shadow duration-300 hover:shadow-[0_24px_48px_-26px_rgba(91,46,145,0.28)] ${
        grey ? 'bg-[#F4F1F8] ring-transparent' : 'bg-white ring-ink-100'
      }`}
    >
      <Link href={`/products/${product.slug}`} className="flex h-full flex-col gap-4 p-4 sm:flex-row sm:items-center sm:gap-6 sm:p-6 lg:p-7">
        {/* Media */}
        <div className="relative order-1 h-40 w-full shrink-0 sm:order-none sm:h-48 sm:w-[46%]">
          <div
            aria-hidden="true"
            className="hero-spotlight pointer-events-none absolute inset-0 rounded-2xl"
          />
          {image && !imageError ? (
            <Image
              src={image}
              alt={product.images?.[0]?.alt_text || product.title}
              fill
              sizes="(max-width: 640px) 90vw, 320px"
              className="bg-media-zoom object-contain p-2"
              onError={() => setImageError(true)}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-ink-300">
              <FallbackIcon className="h-12 w-12" />
            </div>
          )}
        </div>

        {/* Copy */}
        <div className="flex min-w-0 flex-1 flex-col justify-center">
          <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-md bg-champagne_gold px-1.5 py-1 text-[10px] font-bold uppercase leading-none tracking-wide text-ink-900">
              <Star className="h-2.5 w-2.5 fill-ink-900" />
              Featured
            </span>
            <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-brand-600">
              {product.category?.name || product.brand || 'Product'}
            </span>
            {discount > 0 && (
              <span className="rounded-md bg-brand-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                -{discount}%
              </span>
            )}
          </div>

          <h3 className="line-clamp-2 font-display text-[17px] font-bold leading-snug tracking-tight text-ink-900 transition-colors group-hover:text-brand-700 sm:text-[19px] lg:text-[21px]">
            {product.title}
          </h3>

          {product.short_description && (
            <p className="mt-1.5 hidden line-clamp-2 text-[12.5px] leading-relaxed text-ink-500 sm:block">
              {product.short_description}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-baseline gap-2">
            <span className="font-display text-[20px] font-bold leading-none tracking-tight text-ink-900 sm:text-[23px]">
              {formatCurrency(effectivePrice, currencySymbol, currencyCode)}
            </span>
            {onSale && (
              <span className="text-[12.5px] leading-none text-ink-400 line-through">
                {formatCurrency(product.price, currencySymbol, currencyCode)}
              </span>
            )}
            <span
              className={`ml-1 inline-flex items-center gap-1 text-[11px] font-medium ${
                availability.status === 'in_stock'
                  ? 'text-[#2F7A45]'
                  : availability.status === 'supplier_available'
                    ? 'text-[#8A6B17]'
                    : 'text-ink-400'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  availability.status === 'in_stock'
                    ? 'bg-[#2F7A45]'
                    : availability.status === 'supplier_available'
                      ? 'bg-champagne_gold'
                      : 'bg-ink-300'
                }`}
              />
              {availability.shortLabel}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <span className="btn-glow ripple-effect inline-flex h-10 items-center gap-1.5 rounded-lg bg-ink-900 px-4 text-[12.5px] font-semibold text-white transition-colors group-hover:bg-brand-600">
              View product
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
            </span>
            {availability.purchasable && (
              <button
                type="button"
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  if (hasChoices) {
                    router.push(`/products/${product.slug}`);
                    return;
                  }
                  const image = product.images?.[0]?.image_url || '';
                  addItem({
                    productId: product.id,
                    variantId: null,
                    slug: product.slug,
                    title: product.title,
                    image,
                    price: effectivePrice,
                    originalPrice: onSale ? product.price : null,
                    quantity: 1,
                    maxStock:
                      product.availability_status === 'supplier_available'
                        ? 50
                        : Math.max(1, product.stock_quantity || 1),
                  });
                }}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-4 text-[12.5px] font-semibold text-ink-900 transition-all hover:-translate-y-0.5 hover:border-ink-300"
              >
                <ShoppingCart className="h-4 w-4" />
                {hasChoices ? 'Choose options' : 'Add to cart'}
              </button>
            )}
          </div>
        </div>
      </Link>
    </motion.article>
  );
}
