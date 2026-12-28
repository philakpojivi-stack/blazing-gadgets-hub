'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { useWishlist } from '@/hooks/useWishlist';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { ProductCard } from '@/components/storefront/ProductCard';
import { Button } from '@/components/ui/Button';
import type { Product } from '@/types';

export function WishlistClient({
  currencySymbol = '₦',
  currencyCode = 'NGN',
}: {
  currencySymbol?: string;
  currencyCode?: string;
}) {
  const { wishlistIds, loading } = useWishlist();
  const [savedProducts, setSavedProducts] = useState<Product[]>([]);
  const [fetching, setFetching] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (wishlistIds.length === 0 || !isSupabaseConfigured()) {
      setSavedProducts([]);
      setFetching(false);
      return;
    }

    let active = true;
    setFetching(true);
    const supabase = createClient();
    supabase
      .from('products')
      .select(
        '*, category:categories(*), images:product_images(*), options:product_options(*, values:product_option_values(*)), variants:product_variants(*), reviews(rating)'
      )
      .in('id', wishlistIds)
      .eq('status', 'active')
      .then(({ data }) => {
        if (!active) return;
        const normalized = ((data ?? []) as (Product & { reviews?: { rating: number }[] })[]).map(
          (row) => {
            const ratings = Array.isArray(row.reviews) ? row.reviews : [];
            const { reviews: _reviews, source_url: _sourceUrl, ...rest } = row;
            return {
              ...(rest as Product),
              images: [...(row.images ?? [])].sort((a, b) => a.sort_order - b.sort_order),
              avg_rating:
                ratings.length > 0
                  ? Number(
                      (ratings.reduce((s, r) => s + Number(r.rating || 0), 0) / ratings.length).toFixed(2)
                    )
                  : 0,
              review_count: ratings.length,
            } as Product;
          }
        );
        setSavedProducts(normalized);
        setFetching(false);
      });

    return () => {
      active = false;
    };
  }, [loading, wishlistIds]);

  const isLoading = loading || fetching;

  return (
    <div className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-10 lg:py-16">
      <div className="mb-8">
        <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-royal_purple mb-1.5">
          Saved Products
        </p>
        <h1 className="font-display font-extrabold text-[30px] sm:text-[38px] tracking-tight text-text-primary">
          Your Wishlist
        </h1>
        <p className="text-[14px] text-text-secondary mt-1.5">
          Products you save while browsing are stored here so you can find them again easily.
        </p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 lg:gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="aspect-[4/5] rounded-2xl skeleton-shimmer" />
          ))}
        </div>
      ) : savedProducts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-12 text-center">
          <div className="w-16 h-16 rounded-full bg-soft_lavender_grey flex items-center justify-center mx-auto mb-5">
            <Heart className="w-7 h-7 text-royal_purple" />
          </div>
          <h2 className="font-display font-bold text-[22px] text-text-primary mb-2">
            No saved products yet
          </h2>
          <p className="text-[14px] text-text-secondary max-w-md mx-auto mb-7">
            Tap the heart icon on any product to save it to your wishlist.
          </p>
          <Link href="/products">
            <Button variant="primary">Start Shopping</Button>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 lg:gap-5">
          {savedProducts.map((product, idx) => (
            <ProductCard
              key={product.id}
              product={product}
              index={idx}
              currencySymbol={currencySymbol}
              currencyCode={currencyCode}
            />
          ))}
        </div>
      )}
    </div>
  );
}
