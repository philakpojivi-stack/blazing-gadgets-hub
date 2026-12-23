import { redirect } from 'next/navigation';
import { resolveCategorySlug } from '@/lib/plp-params';

/**
 * Correct Gadgets-style category URL (/categories/computing) that sends
 * visitors to the storefront product listing filtered to that category.
 */
export default function CategoryRedirectPage({
  params,
}: {
  params: { slug: string };
}) {
  const slug = resolveCategorySlug(decodeURIComponent(params.slug)) || '';
  redirect(slug ? `/products?category=${encodeURIComponent(slug)}` : '/categories');
}
