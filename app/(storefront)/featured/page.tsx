import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Star } from 'lucide-react';
import { getProducts, getSiteSettings } from '@/lib/data';
import { orderFeaturedForDisplay } from '@/lib/featured';
import { ProductCard } from '@/components/storefront/ProductCard';

export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  return {
    title: `Featured Products | ${settings.site_name}`,
    description: `Explore every currently featured product at ${settings.site_name} - hand-picked gadgets with clear Naira pricing and nationwide delivery across Nigeria.`,
    alternates: { canonical: '/featured' },
  };
}

export default async function FeaturedPage() {
  const [featuredRes, settings] = await Promise.all([
    getProducts({ featuredOnly: true, limit: 500 }),
    getSiteSettings(),
  ]);

  // Only published products explicitly marked Featured are shown, ordered for
  // a varied category mix. This page is the full collection; the homepage
  // shows just a short preview of it.
  const featured = orderFeaturedForDisplay(
    featuredRes.products.filter((p) => p.is_featured && p.status === 'active')
  );

  return (
    <div className="bg-white">
      <section className="mx-auto max-w-container px-4 pb-12 pt-6 sm:px-6 sm:pb-16 sm:pt-8 lg:px-10">
        <nav aria-label="Breadcrumb" className="mb-4 text-[12px] text-ink-400">
          <Link href="/" className="transition-colors hover:text-brand-700">
            Home
          </Link>
          <span className="mx-1.5">/</span>
          <span className="text-ink-600">Featured</span>
        </nav>

        <div className="relative overflow-hidden rounded-2xl border border-ink-100 bg-[linear-gradient(115deg,#FFFFFF_0%,#FAF8FD_52%,#F1EBF8_100%)] px-5 py-7 sm:px-8 sm:py-9">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-brand-600/[0.07] blur-3xl"
          />
          <p className="relative inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-brand-700 ring-1 ring-brand-100">
            <Star className="h-3 w-3 fill-champagne_gold text-champagne_gold" />
            Featured collection
          </p>
          <h1 className="relative mt-3 font-display text-section font-bold tracking-tight text-ink-900">
            Featured Gadgets
          </h1>
          <p className="relative mt-2 max-w-2xl text-[13px] leading-relaxed text-ink-500 sm:text-[14px]">
            {featured.length > 0
              ? `${featured.length} hand-picked ${
                  featured.length === 1 ? 'product' : 'products'
                } right now. This collection refreshes every 24 hours, swapping featured picks for another published product from the same category when one is available.`
              : 'Hand-picked products will appear here as soon as the store team features a published product.'}
          </p>
        </div>

        {featured.length > 0 ? (
          <div className="mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:gap-4 lg:grid-cols-4 lg:gap-5">
            {featured.map((product, idx) => (
              <ProductCard
                key={product.id}
                product={product}
                index={idx}
                currencySymbol={settings.currency_symbol}
                currencyCode={settings.currency_code}
                priority={idx < 4}
              />
            ))}
          </div>
        ) : (
          <div className="mt-8 rounded-2xl border border-dashed border-ink-200 bg-ink-50/60 px-5 py-12 text-center">
            <p className="font-display text-[18px] font-bold text-ink-900">
              No featured products right now
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-ink-500">
              Browse the full catalogue to find your next gadget.
            </p>
            <Link
              href="/products"
              className="btn-glow mt-5 inline-flex h-11 items-center gap-2 rounded-lg bg-brand-600 px-5 text-[13px] font-semibold text-white"
            >
              Shop all products
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
