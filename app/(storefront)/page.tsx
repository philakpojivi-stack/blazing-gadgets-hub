import React from 'react';
import type { Metadata } from 'next';
import {
  getActivePromoBanner,
  getCategories,
  getCategoryProductCounts,
  getHeroSlides,
  getPageContent,
  getProducts,
  getSiteSettings,
  getSocialPosts,
  getTestimonials,
} from '@/lib/data';
import {
  DEFAULT_HOMEPAGE_CONTENT,
  type HomepageContent,
} from '@/lib/storefront-content';
import { getEffectivePrice, isSaleActive } from '@/lib/utils';
import { HomeClient } from '@/components/storefront/HomeClient';

export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  return {
    title: `${settings.site_name} — ${settings.tagline}`,
    description: `Shop practical technology at ${settings.site_name}: laptops, smartphones, power solutions, audio, accessories and smart gadgets with clear Naira pricing and nationwide delivery across Nigeria.`,
    alternates: { canonical: '/' },
  };
}

export default async function HomePage() {
  const [
    settings,
    slides,
    categories,
    catalogRes,
    promoBanner,
    testimonials,
    socialPosts,
    content,
    categoryProductCounts,
  ] = await Promise.all([
    getSiteSettings(),
    getHeroSlides(),
    getCategories(),
    // One catalogue read powers every homepage shelf, so the page can never
    // show "Products coming soon" while active products exist in the store.
    getProducts({ sort: 'newest', limit: 60 }),
    getActivePromoBanner(),
    getTestimonials(),
    getSocialPosts(),
    getPageContent<HomepageContent>('home', DEFAULT_HOMEPAGE_CONTENT),
    getCategoryProductCounts(),
  ]);

  const catalog = catalogRes.products;
  const sellable = catalog.filter((p) => p.availability_status !== 'out_of_stock');
  const flaggedFeatured = catalog.filter((p) => p.is_featured);

  // Featured shelf falls back to the newest sellable products when nothing is
  // flagged as featured in the admin yet. Within the featured set, the higher
  // value items lead the hero + bento tiles.
  const featuredSource = (flaggedFeatured.length > 0 ? flaggedFeatured : sellable.length > 0 ? sellable : catalog)
    .slice()
    .sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
  // Pad the featured rail with the newest remaining products so the horizontal
  // "Featured" rail at the top always has enough cards to scroll.
  const featuredIds = new Set(featuredSource.map((p) => p.id));
  const featured = [...featuredSource, ...catalog.filter((p) => !featuredIds.has(p.id))].slice(0, 10);

  const heroProducts = featuredSource
    .filter((p) => p.images?.[0]?.image_url)
    .slice(0, 5);

  // New arrivals: newest active products that are not already the two hero tiles.
  const bentoIds = new Set(featured.slice(0, 2).map((p) => p.id));
  const newArrivalPool = catalog.filter((p) => !bentoIds.has(p.id));
  const newArrivals = (newArrivalPool.length >= 4 ? newArrivalPool : catalog).slice(0, 12);

  const deals = catalog.filter((p) => isSaleActive(p)).slice(0, 8);
  const bestSellers = [...catalog]
    .sort((a, b) => (b.total_orders || 0) - (a.total_orders || 0))
    .slice(0, 10);

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://blazinggadgetshub.com.ng';
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: settings.site_name,
    url: siteUrl,
    slogan: settings.tagline,
    email: settings.contact_email || undefined,
    telephone: settings.contact_phone || undefined,
    areaServed: 'NG',
    sameAs: [
      settings.social_instagram,
      settings.social_facebook,
      settings.social_tiktok,
      settings.social_youtube,
    ].filter(Boolean),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <HomeClient
        settings={settings}
        slides={slides}
        heroProducts={heroProducts}
        categories={categories}
        categoryProductCounts={categoryProductCounts}
        featured={featured}
        newArrivals={newArrivals}
        bestSellers={bestSellers}
        deals={deals}
        promoBanner={promoBanner}
        testimonials={testimonials}
        socialPosts={socialPosts}
        content={content}
      />
    </>
  );
}
