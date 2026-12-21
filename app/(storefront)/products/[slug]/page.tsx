import React from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import {
  getProductBySlug,
  getProductReviews,
  getProducts,
  getPageContent,
  getSiteSettings,
} from '@/lib/data';
import { PdpClient } from '@/components/storefront/PdpClient';
import { getAvailabilityInfo, getEffectivePrice } from '@/lib/utils';
import { DEFAULT_PRODUCT_CONTENT, type ProductContent } from '@/lib/storefront-content';

export const revalidate = 0;

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const product = await getProductBySlug(params.slug);
  if (!product) return { title: 'Product Not Found' };

  const image = product.og_image_url || product.images?.[0]?.image_url;
  return {
    title: product.meta_title || product.title,
    description:
      product.meta_description ||
      product.short_description ||
      `Buy ${product.title} at Blazing Gadgets Hub with clear Naira pricing and delivery across Nigeria.`,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title: product.meta_title || product.title,
      description: product.meta_description || product.short_description || undefined,
      images: image ? [image] : undefined,
      type: 'website',
    },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: { slug: string };
}) {
  const [product, settings, content] = await Promise.all([
    getProductBySlug(params.slug),
    getSiteSettings(),
    getPageContent<ProductContent>('product', DEFAULT_PRODUCT_CONTENT),
  ]);

  if (!product) notFound();

  const [reviews, sameCategory, fallbackRelated] = await Promise.all([
    getProductReviews(product.id),
    product.category?.slug
      ? getProducts({ categorySlug: product.category.slug, limit: 8 })
      : Promise.resolve({ products: [], total: 0 }),
    getProducts({ limit: 8 }),
  ]);

  const relatedProducts = [
    ...sameCategory.products.filter((p) => p.id !== product.id),
    ...fallbackRelated.products.filter(
      (p) => p.id !== product.id && !sameCategory.products.some((sp) => sp.id === p.id)
    ),
  ].slice(0, 4);

  const availability = getAvailabilityInfo(product);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://blazinggadgetshub.com.ng';
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    image: product.images?.map((i) => i.image_url) ?? [],
    description: product.short_description || product.title,
    sku: product.sku || undefined,
    brand: product.brand ? { '@type': 'Brand', name: product.brand } : undefined,
    offers: {
      '@type': 'Offer',
      url: `${siteUrl}/products/${product.slug}`,
      priceCurrency: settings.currency_code || 'NGN',
      price: getEffectivePrice(product),
      availability:
        availability.status === 'in_stock'
          ? 'https://schema.org/InStock'
          : availability.status === 'supplier_available'
          ? 'https://schema.org/LimitedAvailability'
          : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
    },
  };

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
      { '@type': 'ListItem', position: 2, name: 'Shop', item: `${siteUrl}/products` },
      ...(product.category
        ? [
            {
              '@type': 'ListItem',
              position: 3,
              name: product.category.name,
              item: `${siteUrl}/products?category=${product.category.slug}`,
            },
          ]
        : []),
      {
        '@type': 'ListItem',
        position: product.category ? 4 : 3,
        name: product.title,
        item: `${siteUrl}/products/${product.slug}`,
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }} />
      <PdpClient
        product={product}
        initialReviews={reviews}
        relatedProducts={relatedProducts}
        settings={settings}
        content={content}
      />
    </>
  );
}
