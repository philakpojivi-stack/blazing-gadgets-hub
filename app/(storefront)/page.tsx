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
import { FEATURED_PREVIEW_LIMIT, orderFeaturedForDisplay } from '@/lib/featured';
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
    featuredRes,
    promoBanner,
    testimonials,
    socialPosts,
    content,
    categoryProductCounts,
  ] = await Promise.all([
    getSiteSettings(),
    getHeroSlides(),
    getCategories(),
    // One catalogue read powers the homepage shelves, so the page can never
    // show "Products coming soon" while active products exist in the store.
    getProducts({ sort: 'newest', limit: 60 }),
    // Read every published Featured product directly, independent of the
    // newest-60 window, so older featured items and edits are never missed.
    getProducts({ featuredOnly: true, limit: 500 }),
    getActivePromoBanner(),
    getTestimonials(),
    getSocialPosts(),
    getPageContent<HomepageContent>('home', DEFAULT_HOMEPAGE_CONTENT),
    getCategoryProductCounts(),
  ]);

  const catalog = catalogRes.products;

  // Only real, active products explicitly marked Featured in the admin can
  // appear in the homepage preview or the product-backed hero slides.
  // Nothing is padded or substituted from the rest of the catalogue. The
  // homepage shows just a short preview; the full set lives at /featured.
  const featured = orderFeaturedForDisplay(
    featuredRes.products.filter((p) => p.is_featured && p.status === 'active')
  );

  const heroProducts = [...featured]
    .sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a))
    .filter((p) => p.images?.[0]?.image_url)
    .slice(0, 5);

  // New arrivals: newest active products that are not already in the Featured
  // preview, so the top of the homepage does not repeat the same items.
  const featuredPreviewIds = new Set(featured.slice(0, FEATURED_PREVIEW_LIMIT).map((p) => p.id));
  const newArrivalPool = catalog.filter((p) => !featuredPreviewIds.has(p.id));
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
