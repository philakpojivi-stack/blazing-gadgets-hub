'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Product } from '@/types';
import { ProductCard } from '@/components/storefront/ProductCard';
import { useStorefrontBuilder } from '@/components/storefront/StorefrontBuilderContext';

interface ProductRailProps {
  products: Product[];
  currencySymbol?: string;
  currencyCode?: string;
  /** Used for the arrow button aria-labels, e.g. "Top selling items". */
  label: string;
  priorityCount?: number;
}

/**
 * Horizontal scroll-snap product rail with prev/next buttons.
 * Mirrors the "Top selling items" rail on Correct Gadgets:
 * w-[158px]/w-[180px] snap-start cards, round arrow buttons floating at the
 * vertical centre, hidden scrollbar.
 */
export function ProductRail({
  products,
  currencySymbol = '₦',
  currencyCode = 'NGN',
  label,
  priorityCount = 0,
}: ProductRailProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const inBuilder = useStorefrontBuilder();
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const updateEdges = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateEdges();
    const el = trackRef.current;
    if (!el) return;
    el.addEventListener('scroll', updateEdges, { passive: true });
    window.addEventListener('resize', updateEdges);
    return () => {
      el.removeEventListener('scroll', updateEdges);
      window.removeEventListener('resize', updateEdges);
    };
  }, [updateEdges, products.length]);

  const scrollByPage = (direction: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * Math.max(el.clientWidth * 0.8, 240), behavior: 'smooth' });
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => scrollByPage(-1)}
        aria-label={`Scroll ${label} left`}
        aria-hidden={!canLeft}
        tabIndex={canLeft ? 0 : -1}
        data-bg-allow-click={inBuilder ? 'true' : undefined}
        className={`absolute -left-3 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white text-brand-700 shadow-md ring-1 ring-ink-100 transition-all duration-200 hover:bg-brand-50 hover:scale-105 sm:flex ${
          canLeft ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button
        type="button"
        onClick={() => scrollByPage(1)}
        aria-label={`Scroll ${label} right`}
        aria-hidden={!canRight}
        tabIndex={canRight ? 0 : -1}
        data-bg-allow-click={inBuilder ? 'true' : undefined}
        className={`absolute -right-3 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white text-brand-700 shadow-md ring-1 ring-ink-100 transition-all duration-200 hover:bg-brand-50 hover:scale-105 sm:flex ${
          canRight ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <ChevronRight className="h-5 w-5" />
      </button>

      <div
        ref={trackRef}
        className="rail hide-scrollbar gap-2.5 pb-1 sm:gap-3"
        role="region"
        aria-label={label}
      >
        {products.map((product, idx) => (
          <ProductCard
            key={product.id}
            product={product}
            index={idx}
            currencySymbol={currencySymbol}
            currencyCode={currencyCode}
            variant="rail"
            priority={idx < priorityCount}
          />
        ))}
      </div>
    </div>
  );
}
