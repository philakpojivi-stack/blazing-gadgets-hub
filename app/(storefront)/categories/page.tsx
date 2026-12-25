import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import { ChevronRight, ImageIcon } from 'lucide-react';
import { getCategories, getPageContent, getProducts } from '@/lib/data';
import { getChildCategories, getStorefrontCategoryGroups } from '@/lib/categories';
import { DEFAULT_SHOP_CONTENT, type ShopContent } from '@/lib/storefront-content';
import { RevealHeading3D } from '@/components/storefront/AnimatedText3D';
import { Tilt3DCard } from '@/components/storefront/Tilt3DCard';

export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
  const content = await getPageContent<ShopContent>('shop', DEFAULT_SHOP_CONTENT);
  return {
    title: content.categoriesPage.title,
    description: content.categoriesPage.intro,
    alternates: { canonical: '/categories' },
  };
}

export default async function CategoriesPage() {
  const [categories, content] = await Promise.all([
    getCategories(),
    getPageContent<ShopContent>('shop', DEFAULT_SHOP_CONTENT),
  ]);
  const cp = content.categoriesPage;
  const topCategories = getStorefrontCategoryGroups(categories);

  const productResults = await Promise.all(
    topCategories.map((cat) => getProducts({ categorySlug: cat.slug, limit: 1 }))
  );

  return (
    <div className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-10 lg:py-14">
      <nav aria-label="Breadcrumb" className="text-[12px] text-text-secondary mb-3">
        <Link href="/" className="hover:text-royal_purple">Home</Link>
        <span className="mx-1.5">/</span>
        <span className="text-text-primary font-medium">{cp.title}</span>
      </nav>
      <div className="max-w-2xl mb-8">
        <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-royal_purple mb-1.5">
          {cp.eyebrow}
        </p>
        <RevealHeading3D
          as="h1"
          text={cp.title}
          className="font-display font-extrabold text-[32px] sm:text-[40px] leading-tight tracking-tight mb-3"
        />
        <p className="text-[15px] text-text-secondary leading-relaxed">
          {cp.intro}
        </p>
      </div>

      {topCategories.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-royal_purple/25 bg-background-lavender p-12 text-center text-[14px] text-text-secondary">
          {cp.emptyText}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
          {topCategories.map((cat, idx) => {
            const children = getChildCategories(categories, cat.id);
            const count = productResults[idx]?.total ?? 0;
            return (
              <Tilt3DCard
                key={cat.id}
                reveal
                delay={Math.min(idx, 5) * 0.05}
                intensity={7}
                className="rounded-2xl border border-border-subtle bg-white hover:shadow-card-hover transition-shadow"
              >
                <Link
                  href={`/products?category=${cat.slug}`}
                  className="group relative block aspect-[16/7] overflow-hidden rounded-t-2xl bg-soft_lavender_grey"
                >
                  {cat.image_url ? (
                    <Image
                      src={cat.image_url}
                      alt={cat.name}
                      fill
                      sizes="(max-width: 768px) 100vw, 50vw"
                      className="object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-out motion-safe:group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-royal_purple/50">
                      <ImageIcon className="w-10 h-10" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-text-primary/85 via-text-primary/25 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                    <h2 className="font-display font-extrabold text-[21px] leading-tight">{cat.name}</h2>
                    <p className="text-[13px] text-white/80 mt-1">
                      {count} {count === 1 ? cp.productSingular : cp.productPlural}
                    </p>
                  </div>
                </Link>
                <div className="p-5 [transform:translateZ(16px)]">
                  {cat.description && (
                    <p className="text-[14px] text-text-secondary leading-relaxed mb-3">{cat.description}</p>
                  )}
                  {children.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-4">
                      {children.map((child) => (
                        <Link
                          key={child.id}
                          href={`/products?category=${child.slug}`}
                          className="px-3 py-1.5 rounded-full bg-soft_lavender_grey text-[12px] font-medium text-text-secondary hover:bg-royal_purple-soft hover:text-royal_purple transition-colors"
                        >
                          {child.name}
                        </Link>
                      ))}
                    </div>
                  )}
                  <Link
                    href={`/products?category=${cat.slug}`}
                    className="inline-flex items-center gap-1 text-[14px] font-semibold text-royal_purple hover:underline"
                  >
                    {cp.browseLabel}: {cat.name} <ChevronRight className="w-4 h-4" />
                  </Link>
                </div>
              </Tilt3DCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
