import React, { Suspense } from 'react';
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
import { ProductCardSkeleton } from '@/components/ui/Skeleton';
import { DEFAULT_SHOP_CONTENT, type ShopContent } from '@/lib/storefront-content';

export const revalidate = 0;

type SearchParams = Record<string, string | string[] | undefined>;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const filters = parsePlpParams(searchParams);
  const [categories, settings, content] = await Promise.all([
    getCategories(),
    getSiteSettings(),
    getPageContent<ShopContent>('shop', DEFAULT_SHOP_CONTENT),
  ]);
  const category = categories.find((c) => c.slug === filters.category);
  const title = filters.q
    ? `${content.searchTitlePrefix} "${filters.q}"`
    : category
    ? category.name
    : content.allProductsTitle;
  return {
    title,
    description:
      category?.description ||
      `Browse ${settings.site_name} products with clear Naira pricing, verified details and nationwide delivery across Nigeria.`,
    alternates: { canonical: `/products${filters.category ? `?category=${filters.category}` : ''}` },
    robots: filters.q ? { index: false, follow: true } : undefined,
  };
}

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const filters = parsePlpParams(searchParams);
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
    <Suspense
      fallback={
        <div className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-10 grid grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      }
    >
      <PlpClient
        initialProducts={products}
        total={total}
        categories={categories}
        brands={brands}
        settings={settings}
        initialFilters={{ ...filters, page }}
        basePath="/products"
        pageSize={PLP_PAGE_SIZE}
        content={content}
      />
    </Suspense>
  );
}
