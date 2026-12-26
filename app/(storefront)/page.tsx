import React from 'react';
import type { Metadata } from 'next';
import { getSiteSettings } from '@/lib/data';
import { getHomepageData } from '@/lib/homepage-data';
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
  const data = await getHomepageData();
  const { settings } = data;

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
        settings={data.settings}
        slides={data.slides}
        heroProducts={data.heroProducts}
        categories={data.categories}
        categoryProductCounts={data.categoryProductCounts}
        featured={data.featured}
        newArrivals={data.newArrivals}
        bestSellers={data.bestSellers}
        deals={data.deals}
        promoBanner={data.promoBanner}
        testimonials={data.testimonials}
        socialPosts={data.socialPosts}
        content={data.content}
      />
    </>
  );
}
