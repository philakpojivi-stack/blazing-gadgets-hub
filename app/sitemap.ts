import type { MetadataRoute } from 'next';
import { getCategories, getProducts } from '@/lib/data';

function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL || 'https://blazinggadgetshub.com.ng').replace(/\/+$/, '');
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = siteUrl();
  let products: Awaited<ReturnType<typeof getProducts>>['products'] = [];
  let categories: Awaited<ReturnType<typeof getCategories>> = [];

  try {
    const [productResult, categoryResult] = await Promise.all([
      getProducts({ limit: 200, sort: 'newest' }),
      getCategories(),
    ]);
    products = productResult.products || [];
    categories = categoryResult || [];
  } catch {
    // Return the static routes even if the catalogue query fails.
  }

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${baseUrl}/products`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/categories`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${baseUrl}/deals`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${baseUrl}/featured`, changeFrequency: 'daily', priority: 0.85 },
    { url: `${baseUrl}/about`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${baseUrl}/contact`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${baseUrl}/faq`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${baseUrl}/order-lookup`, changeFrequency: 'monthly', priority: 0.4 },
  ];

  const productRoutes: MetadataRoute.Sitemap = products
    .filter((p) => p.status === 'active')
    .map((p) => ({
      url: `${baseUrl}/products/${p.slug}`,
      lastModified: p.updated_at ? new Date(p.updated_at) : new Date(),
      changeFrequency: 'weekly',
      priority: 0.7,
    }));

  const categoryRoutes: MetadataRoute.Sitemap = categories.map((c) => ({
    url: `${baseUrl}/products?category=${c.slug}`,
    lastModified: c.created_at ? new Date(c.created_at) : new Date(),
    changeFrequency: 'weekly',
    priority: 0.65,
  }));

  const policyRoutes: MetadataRoute.Sitemap = [
    'shipping-delivery',
    'returns-refunds',
    'warranty',
    'privacy-policy',
    'terms-of-service',
  ].map((slug) => ({
    url: `${baseUrl}/policies/${slug}`,
    changeFrequency: 'yearly',
    priority: 0.4,
  }));

  return [...staticRoutes, ...productRoutes, ...categoryRoutes, ...policyRoutes];
}
