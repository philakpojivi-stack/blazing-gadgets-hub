import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { Package } from 'lucide-react';
import { OrderLookupClient } from '@/components/storefront/OrderLookupClient';
import { getPageContent } from '@/lib/data';
import { DEFAULT_ORDER_CONTENT, type OrderContent } from '@/lib/storefront-content';

export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  const content = await getPageContent<OrderContent>('order', DEFAULT_ORDER_CONTENT);
  return {
    title: content.lookupTitle,
    description: content.lookupIntro,
    alternates: { canonical: '/order-lookup' },
  };
}

export default async function OrderLookupPage() {
  const content = await getPageContent<OrderContent>('order', DEFAULT_ORDER_CONTENT);
  return (
    <div className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-12 lg:py-20">
      <div className="max-w-md mx-auto">
        <div className="text-center mb-8">
          <span className="w-14 h-14 rounded-2xl bg-royal_purple-soft text-royal_purple inline-flex items-center justify-center mb-4">
            <Package className="w-7 h-7" />
          </span>
          <h1 className="font-display font-extrabold text-[30px] sm:text-[36px] tracking-tight text-text-primary mb-2">
            {content.lookupTitle}
          </h1>
          <p className="text-[14px] text-text-secondary leading-relaxed">
            {content.lookupIntro}
          </p>
        </div>

        <OrderLookupClient content={content} />

        <p className="text-center text-[13px] text-text-secondary mt-6">
          {content.lookupAccountPrompt}{' '}
          <Link href="/account" className="font-semibold text-royal_purple hover:underline">
            {content.lookupAccountLinkLabel}
          </Link>
        </p>
      </div>
    </div>
  );
}
