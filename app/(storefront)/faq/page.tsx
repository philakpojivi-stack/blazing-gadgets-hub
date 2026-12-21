import React from 'react';
import type { Metadata } from 'next';
import { getPageContent, getSiteSettings } from '@/lib/data';
import { DEFAULT_FAQ_CONTENT, type FaqContent } from '@/lib/storefront-content';
import { FaqClient } from '@/components/storefront/FaqClient';

export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Frequently Asked Questions',
  description:
    'Answers to common questions about ordering, payment, delivery, availability, warranty and returns at Blazing Gadgets Hub.',
  alternates: { canonical: '/faq' },
};

export default async function FaqPage() {
  const [content, settings] = await Promise.all([
    getPageContent<FaqContent>('faq', DEFAULT_FAQ_CONTENT),
    getSiteSettings(),
  ]);
  return <FaqClient content={content} settings={settings} />;
}
