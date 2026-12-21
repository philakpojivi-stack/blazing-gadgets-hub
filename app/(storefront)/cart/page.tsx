import React from 'react';
import type { Metadata } from 'next';
import { getPageContent, getSiteSettings } from '@/lib/data';
import { CartClient } from '@/components/storefront/CartClient';
import { DEFAULT_CART_CONTENT, type CartContent } from '@/lib/storefront-content';

export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Shopping Cart',
  description: 'Review the items in your Blazing Gadgets Hub shopping cart before checkout.',
  alternates: { canonical: '/cart' },
  robots: { index: false, follow: true },
};

export default async function CartPage() {
  const [settings, content] = await Promise.all([
    getSiteSettings(),
    getPageContent<CartContent>('cart', DEFAULT_CART_CONTENT),
  ]);
  return (
    <CartClient
      settings={{
        currency_symbol: settings.currency_symbol,
        currency_code: settings.currency_code,
      }}
      content={content}
    />
  );
}
