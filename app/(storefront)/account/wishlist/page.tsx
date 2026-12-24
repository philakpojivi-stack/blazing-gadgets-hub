import React from 'react';
import type { Metadata } from 'next';
import { getSiteSettings } from '@/lib/data';
import { WishlistClient } from '@/components/storefront/WishlistClient';

export const revalidate = 0;

export const metadata: Metadata = {
  title: 'My Wishlist',
  description: 'Products you have saved for later at Blazing Gadgets Hub.',
  alternates: { canonical: '/account/wishlist' },
  robots: { index: false, follow: true },
};

export default async function WishlistPage() {
  const settings = await getSiteSettings();
  return (
    <WishlistClient
      currencySymbol={settings.currency_symbol}
      currencyCode={settings.currency_code}
    />
  );
}
