import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import { CheckCircle2, ShieldCheck, Truck } from 'lucide-react';
import { getPageContent } from '@/lib/data';
import {
  DEFAULT_ABOUT_CONTENT,
  type AboutContent,
} from '@/lib/storefront-content';

export const revalidate = 0;

export const metadata: Metadata = {
  title: 'About Us',
  description:
    'Learn about Blazing Gadgets Hub — a Nigerian technology retailer helping students, professionals, small businesses and families choose practical gadgets with clear Naira pricing and honest product information.',
  alternates: { canonical: '/about' },
};

export default async function AboutPage() {
  const content = await getPageContent<AboutContent>('about', DEFAULT_ABOUT_CONTENT);

  return (
    <div className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-12 lg:py-20 space-y-16">
      <div className="max-w-3xl space-y-4">
        <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-royal_purple">
          {content.eyebrow}
        </p>
        <h1 className="font-display font-extrabold text-[34px] sm:text-[46px] leading-[1.1] tracking-tight text-text-primary">
          {content.title}
        </h1>
        <p className="text-[16px] text-text-secondary leading-relaxed whitespace-pre-line">
          {content.intro}
        </p>
      </div>

      {content.image_url && (
        <div className="relative aspect-[16/7] w-full rounded-2xl overflow-hidden bg-soft_lavender_grey">
          <Image
            src={content.image_url}
            alt={content.image_alt || content.title}
            fill
            sizes="100vw"
            className="object-cover"
          />
        </div>
      )}

      {content.values.length > 0 && (
        <div className="space-y-6">
          {(content.valuesEyebrow || content.valuesTitle) && (
            <div className="max-w-2xl">
              {content.valuesEyebrow && (
                <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-royal_purple mb-1.5">
                  {content.valuesEyebrow}
                </p>
              )}
              {content.valuesTitle && (
                <h2 className="font-display font-extrabold text-[26px] sm:text-[32px] leading-tight tracking-tight text-text-primary">
                  {content.valuesTitle}
                </h2>
              )}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {content.values.map((item, idx) => (
              <div
                key={`${item.title}-${idx}`}
                className="bg-white rounded-2xl border border-border-subtle shadow-card p-6 space-y-2.5"
              >
                <span className="w-9 h-9 rounded-xl bg-royal_purple-soft text-royal_purple flex items-center justify-center mb-2">
                  {idx % 3 === 0 ? (
                    <CheckCircle2 className="w-[18px] h-[18px]" />
                  ) : idx % 3 === 1 ? (
                    <ShieldCheck className="w-[18px] h-[18px]" />
                  ) : (
                    <Truck className="w-[18px] h-[18px]" />
                  )}
                </span>
                <h3 className="font-display font-bold text-[18px] text-text-primary">
                  {item.title}
                </h3>
                <p className="text-[14px] text-text-secondary leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-2xl bg-text-primary text-white p-8 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="max-w-xl">
          <h2 className="font-display font-extrabold text-[22px] sm:text-[26px] mb-2">
            {content.ctaTitle}
          </h2>
          <p className="text-[14px] text-white/70">
            {content.ctaBody}
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <Link
            href={content.cta_link || '/products'}
            className="inline-flex items-center h-12 px-6 rounded-xl bg-royal_purple hover:bg-royal_purple-hover text-white text-[14px] font-semibold transition-colors"
          >
            {content.cta_text || 'Shop Now'}
          </Link>
          <Link
            href={content.secondaryCtaLink || '/contact'}
            className="inline-flex items-center h-12 px-6 rounded-xl bg-white/10 hover:bg-white/15 text-white text-[14px] font-semibold transition-colors"
          >
            {content.secondaryCtaText || 'Contact Us'}
          </Link>
        </div>
      </div>
    </div>
  );
}
