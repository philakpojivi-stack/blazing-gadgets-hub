import React from 'react';
import type { Metadata } from 'next';
import {
  getActivePromoBanner,
  getCategories,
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
    featuredRes,
    newArrivalsRes,
    bestSellersRes,
    dealsRes,
    promoBanner,
    testimonials,
    socialPosts,
    content,
  ] = await Promise.all([
    getSiteSettings(),
    getHeroSlides(),
    getCategories(),
    getProducts({ featuredOnly: true, limit: 4 }),
    getProducts({ sort: 'newest', limit: 4 }),
    getProducts({ sort: 'popular', limit: 4 }),
    getProducts({ dealsOnly: true, limit: 4 }),
    getActivePromoBanner(),
    getTestimonials(),
    getSocialPosts(),
    getPageContent<HomepageContent>('home', DEFAULT_HOMEPAGE_CONTENT),
  ]);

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
        categories={categories}
        featured={featuredRes.products}
        newArrivals={newArrivalsRes.products}
        bestSellers={bestSellersRes.products}
        deals={dealsRes.products}
        promoBanner={promoBanner}
        testimonials={testimonials}
        socialPosts={socialPosts}
        content={content}
      />
    </>
  );
}
