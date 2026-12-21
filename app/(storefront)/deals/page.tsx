import React from 'react';
import type { Metadata } from 'next';
import {
  getBrands,
  getCategories,
  getPageContent,
  getProducts,
  getSiteSettings,
} from '@/lib/data';
import { parsePlpParams, plpFiltersToQuery, PLP_PAGE_SIZE } from '@/lib/plp-params';
import { PlpClient } from '@/components/storefront/PlpClient';
import { DEFAULT_SHOP_CONTENT, type ShopContent } from '@/lib/storefront-content';

export const revalidate = 0;

type SearchParams = Record<string, string | string[] | undefined>;

export async function generateMetadata(): Promise<Metadata> {
  const content = await getPageContent<ShopContent>('shop', DEFAULT_SHOP_CONTENT);
  return {
    title: content.dealsTitle,
    description:
      'Current deals and promotions on practical gadgets at Blazing Gadgets Hub. Clear Naira pricing and nationwide delivery across Nigeria.',
    alternates: { canonical: '/deals' },
  };
}

export default async function DealsPage({ searchParams }: { searchParams: SearchParams }) {
  const parsed = parsePlpParams(searchParams);
  const filters = { ...parsed, deals: true };
  const page = Math.max(1, filters.page || 1);
  const offset = (page - 1) * PLP_PAGE_SIZE;

  const [{ products, total }, categories, brands, settings, content] = await Promise.all([
    getProducts({ ...(plpFiltersToQuery(filters) as Parameters<typeof getProducts>[0]), offset }),
    getCategories(),
    getBrands(),
    getSiteSettings(),
    getPageContent<ShopContent>('shop', DEFAULT_SHOP_CONTENT),
  ]);

  return (
    <PlpClient
      initialProducts={products}
      total={total}
      categories={categories}
      brands={brands}
      settings={settings}
      initialFilters={{ ...filters, page }}
      basePath="/deals"
      pageSize={PLP_PAGE_SIZE}
      lockedDeals
      content={content}
    />
  );
}
