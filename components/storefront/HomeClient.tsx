'use client';

import React, { useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BatteryCharging,
  FileText,
  Laptop,
  Mail,
  MessageCircle,
  Package,
  Quote,
  RefreshCcw,
  Router,
  ShieldCheck,
  Sparkles,
  Star,
  Tag,
  Truck,
  Tv,
} from 'lucide-react';
import type {
  Category,
  HeroSlide,
  Product,
  PromoBanner,
  SiteSettings,
  SocialPost,
  Testimonial,
} from '@/types';
import type {
  HomepageContent,
  HomepageSectionId,
  HomepageSectionSpacing,
  SolutionItem,
  TrustBadge,
} from '@/lib/storefront-content';
import {
  HOMEPAGE_SECTION_META,
  normalizeHomepageLayout,
} from '@/lib/storefront-content';
import { ProductCard } from '@/components/storefront/ProductCard';
import { ProductRail } from '@/components/storefront/ProductRail';
import { Tilt3DCard } from '@/components/storefront/Tilt3DCard';
import { NewsletterForm } from '@/components/storefront/NewsletterForm';
import { CategoryIcon } from '@/components/storefront/CategoryIcon';
import { HeroSlider, type HeroItem } from '@/components/storefront/home/HeroSlider';
import { SectionHeading } from '@/components/storefront/home/SectionHeading';
import { FEATURED_PREVIEW_LIMIT } from '@/lib/featured';
import {
  heroEyebrow,
  heroHook,
  heroOverridePath,
  heroSubheading,
} from '@/lib/hero-copy';
import {
  getCategoryDescendantIds,
  getChildCategories,
  getStorefrontCategoryGroups,
} from '@/lib/categories';
import { formatCurrency, getDiscountPercentage, isSaleActive } from '@/lib/utils';

export interface HomeClientProps {
  settings: SiteSettings;
  slides: HeroSlide[];
  heroProducts?: Product[];
  categories: Category[];
  categoryProductCounts?: Record<string, number>;
  featured: Product[];
  newArrivals: Product[];
  bestSellers: Product[];
  deals: Product[];
  promoBanner: PromoBanner | null;
  testimonials: Testimonial[];
  socialPosts: SocialPost[];
  content: HomepageContent;
  selectedSection?: HomepageSectionId | null;
}

function BuilderSection({
  id,
  order,
  visible,
  spacing,
  selected,
  children,
}: {
  id: HomepageSectionId;
  order: number;
  visible: boolean;
  spacing: HomepageSectionSpacing;
  selected?: boolean;
  children: React.ReactNode;
}) {
  if (!visible || children === null || children === undefined || children === false) return null;
  return (
    <div
      data-bg-section={id}
      data-bg-label={HOMEPAGE_SECTION_META[id].label}
      data-bg-selected={selected ? 'true' : undefined}
      data-bg-spacing={spacing}
      style={{ order }}
      className={`relative w-full ${
        spacing === 'compact'
          ? '-my-2 sm:-my-3'
          : spacing === 'roomy'
            ? 'py-3 sm:py-5'
            : ''
      }`}
    >
      {children}
    </div>
  );
}

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

const TRUST_ICONS = {
  truck: Truck,
  shield: ShieldCheck,
  refresh: RefreshCcw,
  award: Sparkles,
  globe: Package,
} as const;

function solutionIcon(item: SolutionItem) {
  const text = `${item.title} ${item.audience} ${item.href}`.toLowerCase();
  if (/study|student|laptop|campus/.test(text)) return Laptop;
  if (/remote|work|connect|network/.test(text)) return Router;
  if (/power|solar|backup|charg/.test(text)) return BatteryCharging;
  if (/entertain|smart|family|tv|home/.test(text)) return Tv;
  return Sparkles;
}

function TrustBadgeIcon({ icon }: { icon: TrustBadge['icon'] }) {
  const Icon = TRUST_ICONS[icon] || ShieldCheck;
  return <Icon className="h-[18px] w-[18px]" aria-hidden="true" />;
}

function Reveal({
  children,
  delay = 0,
  y = 18,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  y?: number;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-50px' }}
      transition={{ duration: 0.5, delay, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}

/** Build hero slides from hero_slides rows, or fall back to real featured products. */
function buildHeroItems(
  slides: HeroSlide[],
  heroProducts: Product[],
  content: HomepageContent,
  settings: SiteSettings
): HeroItem[] {
  if (slides.length > 0) {
    return slides.map((slide, idx) => ({
      id: slide.id || `slide-${idx}`,
      source: 'slide' as const,
      entityId: slide.id || null,
      eyebrow: slide.eyebrow || content.hero.eyebrow || settings.tagline,
      heading: slide.heading,
      subheading: slide.subheading || content.hero.description,
      image_url: slide.image_url,
      image_alt: slide.image_alt || slide.heading,
      cta_text: slide.cta_text || content.hero.primaryLabel,
      cta_link: slide.cta_link || content.hero.primaryHref || '/products',
      secondary_cta_text: slide.secondary_cta_text || content.hero.secondaryLabel,
      secondary_cta_link: slide.secondary_cta_link || content.hero.secondaryHref || '#categories',
      badge: 'In stock now',
    }));
  }

  const withImages = heroProducts.filter((p) => p.images?.[0]?.image_url).slice(0, 5);
  if (withImages.length > 0) {
    return withImages.map((product) => {
      const onSale = isSaleActive(product);
      const price = product.sale_price ?? product.price;
      const override = content.heroProductOverrides?.[product.id];
      return {
        id: `product-${product.id}`,
        source: 'product' as const,
        eyebrow: override?.eyebrow?.trim() || heroEyebrow(product),
        productName: product.title,
        heading: override?.hook?.trim() || heroHook(product),
        subheading: override?.subheading?.trim() || heroSubheading(product),
        image_url: product.images?.[0]?.image_url || null,
        image_alt: product.title,
        cta_text: content.hero.productCtaLabel || 'Shop Now',
        cta_link: `/products/${product.slug}`,
        secondary_cta_text: content.hero.secondaryLabel,
        secondary_cta_link: content.hero.secondaryHref || '#categories',
        price: formatCurrency(price, settings.currency_symbol, settings.currency_code),
        old_price:
          onSale && product.price > price
            ? formatCurrency(product.price, settings.currency_symbol, settings.currency_code)
            : null,
        badge: onSale ? 'Deal' : 'Featured',
        fieldPaths: {
          eyebrow: heroOverridePath(product.id, 'eyebrow'),
          hook: heroOverridePath(product.id, 'hook'),
          subheading: heroOverridePath(product.id, 'subheading'),
        },
      };
    });
  }

  return [
    {
      id: 'fallback-hero',
      source: 'fallback' as const,
      eyebrow: content.hero.eyebrow || settings.tagline,
      heading: `${content.hero.title} ${content.hero.titleHighlight}`.trim(),
      subheading: content.hero.description,
      cta_text: content.hero.primaryLabel,
      cta_link: content.hero.primaryHref || '/products',
      secondary_cta_text: content.hero.secondaryLabel,
      secondary_cta_link: content.hero.secondaryHref || '#categories',
    },
  ];
}

export function HomeClient({
  settings,
  slides,
  heroProducts = [],
  categories,
  categoryProductCounts = {},
  featured,
  newArrivals,
  bestSellers,
  deals,
  promoBanner,
  testimonials,
  socialPosts,
  content,
  selectedSection = null,
}: HomeClientProps) {
  const reduceMotion = useReducedMotion();

  const sectionSettings = useMemo(() => normalizeHomepageLayout(content.layout), [content.layout]);
  const sectionOrder = useMemo(
    () =>
      Object.fromEntries(
        sectionSettings.map((setting, idx) => [setting.id, idx])
      ) as Record<HomepageSectionId, number>,
    [sectionSettings]
  );
  const sectionSetting = (id: HomepageSectionId) =>
    sectionSettings.find((setting) => setting.id === id) ?? {
      id,
      visible: true,
      spacing: 'normal' as const,
    };

  const shopCategories = getStorefrontCategoryGroups(categories);
  const realBestSellers = bestSellers.filter((product) => (product.total_orders || 0) > 0);

  const heroItems = useMemo(
    () => buildHeroItems(slides, heroProducts, content, settings),
    [slides, heroProducts, content, settings]
  );

  const categoryCount = (category: Category) =>
    getCategoryDescendantIds(categories, category.id).reduce(
      (sum, id) => sum + (categoryProductCounts[id] || 0),
      0
    );

  const featuredPreview = featured.slice(0, FEATURED_PREVIEW_LIMIT);
  const hasAnyProducts =
    featured.length + newArrivals.length + realBestSellers.length + deals.length > 0;

  const maxDiscount = deals.reduce((max, product) => {
    if (!isSaleActive(product)) return max;
    return Math.max(max, getDiscountPercentage(product.price, product.sale_price));
  }, 0);

  const whatsappHref = settings.whatsapp_number
    ? `https://wa.me/${settings.whatsapp_number.replace(/\D/g, '').replace(/^0/, '234')}`
    : null;

  const whyIcons = [Tag, ShieldCheck, Package, Truck, MessageCircle, FileText];

  const builderSectionProps = (id: HomepageSectionId) => {
    const setting = sectionSetting(id);
    return {
      id,
      order: sectionOrder[id] ?? 0,
      visible: setting.visible,
      spacing: setting.spacing,
      selected: selectedSection === id,
    };
  };

  return (
    <div className="flex w-full flex-col bg-white">
      {/* ============================= HERO ============================= */}
      <BuilderSection {...builderSectionProps('hero')}>
        <HeroSlider slides={heroItems} highlights={content.hero.highlights} />
      </BuilderSection>

      {/* ============================= TRUST STRIP ============================= */}
      <BuilderSection {...builderSectionProps('trustBadges')}>
        <section className="mx-auto max-w-container px-4 pt-6 sm:px-6 sm:pt-8 lg:px-10">
          <div className="grid grid-cols-2 gap-x-3 gap-y-4 rounded-2xl border border-ink-100 bg-white px-4 py-4 sm:grid-cols-3 sm:px-6 lg:grid-cols-5 lg:gap-2">
            {content.trustBadges.map((badge, idx) => (
              <motion.div
                key={`${badge.label}-${idx}`}
                initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.35, delay: idx * 0.05, ease: EASE_OUT }}
                className={`group flex items-center gap-2.5 ${
                  idx === content.trustBadges.length - 1 && content.trustBadges.length % 2 === 1
                    ? 'col-span-2 sm:col-span-1'
                    : ''
                }`}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:bg-brand-600 group-hover:text-white">
                  <TrustBadgeIcon icon={badge.icon} />
                </span>
                <span
                  data-bg-field={`trustBadges.${idx}.label`}
                  className="text-[11.5px] font-medium leading-snug text-ink-800 sm:text-[12.5px]"
                >
                  {badge.label}
                </span>
              </motion.div>
            ))}
          </div>
        </section>
      </BuilderSection>

      {hasAnyProducts ? (
        <>
          {/* ============================= FEATURED PREVIEW GRID ============================= */}
          <BuilderSection {...builderSectionProps('featured')}>
            {featuredPreview.length > 0 && (
              <section id="featured" className="mx-auto max-w-container px-4 pt-8 sm:px-6 sm:pt-12 lg:px-10">
                <SectionHeading
                  eyebrow={content.featured.eyebrow}
                  title={content.featured.title}
                  subtitle={content.featured.subtitle}
                  linkLabel={content.featured.linkLabel}
                  linkHref="/featured"
                  fieldBase="featured"
                  linkField="featured.linkLabel"
                />
              <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4 lg:gap-5">
                {featuredPreview.map((product, idx) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    index={idx}
                    currencySymbol={settings.currency_symbol}
                    currencyCode={settings.currency_code}
                    priority={idx < FEATURED_PREVIEW_LIMIT}
                  />
                ))}
              </div>
              {featured.length > FEATURED_PREVIEW_LIMIT && (
                <div className="mt-6 flex justify-center sm:mt-8">
                  <Link
                    href="/featured"
                    data-bg-field="featured.linkLabel"
                    className="group inline-flex h-11 items-center gap-2 rounded-lg border border-ink-200 bg-white px-5 text-[13px] font-semibold text-ink-900 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:text-brand-700"
                  >
                    {content.featured.linkLabel}
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>
                </div>
              )}
            </section>
            )}
          </BuilderSection>

          {/* ============================= CATEGORIES ============================= */}
          <BuilderSection {...builderSectionProps('categories')}>
            <section id="categories" className="mx-auto max-w-container px-4 py-10 sm:px-6 sm:py-14 lg:px-10">
              <SectionHeading
                eyebrow={content.categories.eyebrow}
                title={content.categories.title}
                subtitle={content.categories.subtitle}
                linkLabel={content.categories.linkLabel}
                linkHref="/categories"
                fieldBase="categories"
                linkField="categories.linkLabel"
              />
            {shopCategories.length === 0 ? (
              <p
                data-bg-field="categories.emptyText"
                className="rounded-xl border border-dashed border-ink-200 bg-ink-50/60 px-4 py-8 text-center text-[13px] text-ink-500"
              >
                {content.categories.emptyText}
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
                {shopCategories.map((category, idx) => {
                  const count = categoryCount(category);
                  const children = getChildCategories(categories, category.id);
                  return (
                    <Tilt3DCard
                      key={category.id}
                      reveal
                      delay={Math.min(idx, 5) * 0.05}
                      intensity={8}
                      className="group flex h-full flex-col rounded-2xl border border-ink-100 bg-white p-4 transition-[border-color,box-shadow] duration-300 hover:border-brand-200 hover:shadow-[0_24px_48px_-22px_rgba(91,46,145,0.34)] sm:p-5"
                    >
                      <Link
                        href={`/products?category=${category.slug}`}
                        className="flex items-center gap-3 [transform:translateZ(18px)] [transform-style:preserve-3d]"
                      >
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition-all duration-300 [transform:translateZ(22px)] group-hover:scale-105 group-hover:bg-brand-600 group-hover:text-white">
                          <CategoryIcon slug={category.slug} className="h-5 w-5" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="font-display text-[14px] font-bold leading-tight text-ink-900 transition-colors group-hover:text-brand-700">
                              {category.name}
                            </span>
                            <ArrowRight className="h-4 w-4 shrink-0 text-ink-300 transition-all duration-300 group-hover:translate-x-0.5 group-hover:text-brand-600" />
                          </span>
                          <span className="mt-1 block text-[11px] leading-none text-ink-400">
                            {count > 0
                              ? `${count} ${count === 1 ? 'item' : 'items'}`
                              : `${children.length > 0 ? `${children.length} subcategories` : 'Browse range'}`}
                          </span>
                        </span>
                      </Link>
                      {children.length > 0 ? (
                        <ul className="mt-3.5 flex flex-wrap gap-1.5 border-t border-ink-100 pt-3 [transform:translateZ(10px)]">
                          {children.slice(0, 6).map((child) => (
                            <li key={child.id}>
                              <Link
                                href={`/products?category=${child.slug}`}
                                className="inline-flex items-center rounded-full bg-ink-50 px-2.5 py-1 text-[11px] font-medium leading-tight text-ink-600 transition-colors hover:bg-brand-50 hover:text-brand-700"
                              >
                                {child.name}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : category.description ? (
                        <p className="mt-3.5 line-clamp-2 border-t border-ink-100 pt-3 text-[11.5px] leading-relaxed text-ink-500 [transform:translateZ(10px)]">
                          {category.description}
                        </p>
                      ) : null}
                    </Tilt3DCard>
                  );
                })}
              </div>
            )}
            </section>
          </BuilderSection>

          {/* ============================= PROMO BANNER ============================= */}
          <BuilderSection {...builderSectionProps('promo')}>
            {promoBanner && (
            <section className="mx-auto max-w-container px-4 pb-10 sm:px-6 lg:px-10 lg:pb-14">
              <Reveal>
                <div
                  data-bg-entity="promo"
                  className="relative flex flex-col justify-between gap-5 overflow-hidden rounded-2xl bg-ink-900 p-6 text-white sm:flex-row sm:items-center sm:p-8 lg:p-10"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-brand-600/40 blur-3xl"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-brand-500/20 blur-3xl"
                  />
                  {promoBanner.image_url && (
                    <Image
                      src={promoBanner.image_url}
                      alt={promoBanner.title}
                      fill
                      sizes="(max-width: 1024px) 100vw, 1260px"
                      className="object-cover opacity-20"
                    />
                  )}
                  <div className="relative max-w-xl">
                    <p
                      data-bg-field="promo.eyebrow"
                      className="inline-flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.16em] text-brand-300"
                    >
                      <Tag className="h-3.5 w-3.5" />
                      {content.promo.eyebrow}
                    </p>
                    <h3 className="mt-2 font-display text-[22px] font-bold leading-tight tracking-tight sm:text-[28px]">
                      {promoBanner.title}
                    </h3>
                    {promoBanner.subtitle && (
                      <p className="mt-2 text-[13px] leading-relaxed text-white/70 sm:text-[14px]">
                        {promoBanner.subtitle}
                      </p>
                    )}
                  </div>
                  {promoBanner.cta_text && promoBanner.cta_link && (
                    <Link
                      href={promoBanner.cta_link}
                      className="btn-glow ripple-effect group relative inline-flex h-11 w-fit shrink-0 items-center gap-2 rounded-lg bg-brand-600 px-6 text-[13px] font-semibold text-white transition-colors hover:bg-brand-500 sm:h-12"
                    >
                      {promoBanner.cta_text}
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </Link>
                  )}
                </div>
              </Reveal>
            </section>
            )}
          </BuilderSection>

          {/* ============================= SHOP BY NEED ============================= */}
          <BuilderSection {...builderSectionProps('solutions')}>
            <section className="mx-auto max-w-container px-4 pb-10 sm:px-6 lg:px-10 lg:pb-14">
              <SectionHeading
                eyebrow={content.solutions.eyebrow}
                title={content.solutions.title}
                subtitle={content.solutions.intro}
                linkLabel={content.shopLinkLabel}
                linkHref="/products"
                fieldBase="solutions"
                subtitleField="solutions.intro"
                linkField="shopLinkLabel"
              />
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:gap-5">
              {content.solutions.items.slice(0, 4).map((item, idx) => {
                const Icon = solutionIcon(item);
                const dark = idx === 0;
                return (
                  <Tilt3DCard
                    key={`${item.title}-${idx}`}
                    reveal
                    delay={Math.min(idx, 3) * 0.06}
                    intensity={7}
                    className="h-full"
                  >
                    <Link
                      href={item.href}
                      className={`group relative flex h-full min-h-[208px] flex-col overflow-hidden rounded-2xl p-4 transition-all duration-300 sm:min-h-[236px] sm:p-5 ${
                        dark
                          ? 'bg-ink-900 text-white shadow-[0_24px_48px_-28px_rgba(62,29,107,0.8)]'
                          : 'border border-ink-100 bg-white shadow-[0_1px_2px_rgba(31,27,36,0.04)] hover:border-brand-200 hover:shadow-[0_20px_40px_-24px_rgba(91,46,145,0.22)]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full blur-2xl transition-transform duration-500 group-hover:scale-125 ${
                          dark ? 'bg-brand-600/40' : 'bg-brand-500/10'
                        }`}
                      />
                      <span
                        aria-hidden="true"
                        className={`absolute right-3 top-2 select-none font-display text-[44px] font-bold leading-none ${
                          dark ? 'text-white/[0.08]' : 'text-brand-600/[0.08]'
                        }`}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span
                        className={`relative mb-3 flex h-10 w-10 items-center justify-center rounded-lg transition-transform duration-300 group-hover:-translate-y-0.5 ${
                          dark ? 'bg-brand-600 text-white' : 'bg-brand-50 text-brand-600 group-hover:bg-brand-600 group-hover:text-white'
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <span
                        data-bg-field={`solutions.items.${idx}.audience`}
                        className={`relative text-[9.5px] font-bold uppercase tracking-[0.14em] sm:text-[10px] ${
                          dark ? 'text-brand-300' : 'text-brand-600'
                        }`}
                      >
                        {item.audience}
                      </span>
                      <h3
                        data-bg-field={`solutions.items.${idx}.title`}
                        className={`relative mt-1.5 font-display text-[15px] font-bold leading-tight tracking-tight sm:text-[17.5px] ${
                          dark ? 'text-white' : 'text-ink-900'
                        }`}
                      >
                        {item.title}
                      </h3>
                      <p
                        data-bg-field={`solutions.items.${idx}.description`}
                        className={`relative mt-2 hidden text-[12px] leading-relaxed line-clamp-3 sm:block sm:text-[12.5px] ${
                          dark ? 'text-white/65' : 'text-ink-500'
                        }`}
                      >
                        {item.description}
                      </p>
                      <span
                        data-bg-field={`solutions.items.${idx}.linkLabel`}
                        className={`relative mt-auto inline-flex items-center gap-1.5 pt-4 text-[11px] font-semibold leading-snug sm:text-[12px] ${
                          dark ? 'text-brand-300' : 'text-brand-700'
                        }`}
                      >
                        {item.linkLabel}
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-1" />
                      </span>
                    </Link>
                  </Tilt3DCard>
                );
              })}
            </div>
            </section>
          </BuilderSection>

          {/* ============================= NEW ARRIVALS RAIL ============================= */}
          <BuilderSection {...builderSectionProps('newArrivals')}>
            {newArrivals.length > 0 && (
            <section className="mt-2 w-full bg-[#FAF8FD] py-10 sm:py-14">
              <div className="mx-auto max-w-container px-4 sm:px-6 lg:px-10">
                <SectionHeading
                  eyebrow={content.newArrivals.eyebrow}
                  title={content.newArrivals.title}
                  subtitle={content.newArrivals.subtitle}
                  linkLabel={content.newArrivals.linkLabel}
                  linkHref="/products?sort=newest"
                  fieldBase="newArrivals"
                  linkField="newArrivals.linkLabel"
                />
                <ProductRail
                  products={newArrivals}
                  label={content.newArrivals.title}
                  currencySymbol={settings.currency_symbol}
                  currencyCode={settings.currency_code}
                />
              </div>
            </section>
            )}
          </BuilderSection>

          {/* ============================= DEALS ============================= */}
          <BuilderSection {...builderSectionProps('deals')}>
            {deals.length > 0 && (
            <section className="w-full bg-ink-900 py-10 text-white sm:py-14">
              <div className="mx-auto max-w-container px-4 sm:px-6 lg:px-10">
                <div className="mb-5 flex flex-col gap-3 sm:mb-7 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p
                      data-bg-field="deals.eyebrow"
                      className="mb-1.5 inline-flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.16em] text-brand-300 sm:text-[11px]"
                    >
                      <span className="h-px w-5 bg-brand-300" aria-hidden="true" />
                      {content.deals.eyebrow}
                    </p>
                    <h2
                      data-bg-field="deals.title"
                      className="font-display text-section font-bold tracking-tight text-white"
                    >
                      {content.deals.title}{' '}
                      <span className="text-brand-400">— up to -{maxDiscount > 0 ? maxDiscount : 20}% off</span>
                    </h2>
                  </div>
                  <p
                    data-bg-field="deals.description"
                    className="mt-2 max-w-xl text-[13px] leading-relaxed text-white/65 sm:text-[14px]"
                  >
                    {content.deals.description}
                  </p>
                  <Link
                    href="/deals"
                    data-bg-field="deals.linkLabel"
                    className="group mt-3 inline-flex w-fit items-center gap-1 text-[12.5px] font-semibold text-brand-300 transition-colors hover:text-white sm:mt-0 sm:text-[13px]"
                  >
                    {content.deals.linkLabel}
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </Link>
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 lg:gap-5">
                  {deals.slice(0, 8).map((product, idx) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      index={idx}
                      currencySymbol={settings.currency_symbol}
                      currencyCode={settings.currency_code}
                    />
                  ))}
                </div>
              </div>
            </section>
            )}
          </BuilderSection>

          {/* ============================= BEST SELLERS RAIL ============================= */}
          <BuilderSection {...builderSectionProps('bestSellers')}>
            {realBestSellers.length > 0 && (
            <section className="mx-auto max-w-container px-4 pt-10 sm:px-6 sm:pt-14 lg:px-10">
              <SectionHeading
                eyebrow={content.bestSellers.eyebrow}
                title={content.bestSellers.title}
                linkLabel={content.bestSellers.linkLabel}
                linkHref="/products?sort=popular"
                fieldBase="bestSellers"
                linkField="bestSellers.linkLabel"
              />
              <ProductRail
                products={realBestSellers}
                label={content.bestSellers.title}
                currencySymbol={settings.currency_symbol}
                currencyCode={settings.currency_code}
              />
            </section>
            )}
          </BuilderSection>
        </>
      ) : (
        /* ============================= EMPTY CATALOGUE ============================= */
        <BuilderSection {...builderSectionProps('featured')}>
        <section className="mx-auto max-w-container px-4 py-10 sm:px-6 lg:px-10">
          <Reveal>
            <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-ink-200 bg-ink-50/60 px-5 py-10 text-center sm:px-8">
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-brand-600 shadow-sm ring-1 ring-ink-100">
                <Package className="h-7 w-7" />
              </span>
              <div>
                <p
                  data-bg-field="featured.emptyTitle"
                  className="font-display text-[18px] font-bold text-ink-900"
                >
                  {content.featured.emptyTitle}
                </p>
                <p
                  data-bg-field="featured.emptyText"
                  className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-ink-500"
                >
                  {content.featured.emptyText}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2.5">
                <Link
                  href="/products"
                  data-bg-field="featured.emptyCtaLabel"
                  className="btn-glow inline-flex h-11 items-center gap-2 rounded-lg bg-brand-600 px-5 text-[13px] font-semibold text-white"
                >
                  {content.featured.emptyCtaLabel}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                {whatsappHref && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-bg-field="featured.emptyWhatsappLabel"
                    className="inline-flex h-11 items-center gap-2 rounded-lg border border-ink-200 bg-white px-5 text-[13px] font-semibold text-ink-900"
                  >
                    <MessageCircle className="h-4 w-4 text-brand-600" />
                    {content.featured.emptyWhatsappLabel}
                  </a>
                )}
              </div>
            </div>
          </Reveal>
        </section>
        </BuilderSection>
      )}

      {/* ============================= WHY SHOP ============================= */}
      <BuilderSection {...builderSectionProps('whyShop')}>
      <section className="mx-auto max-w-container px-4 py-10 sm:px-6 sm:py-14 lg:px-10">
        <div className="grid gap-6 lg:grid-cols-12 lg:gap-10">
          <Reveal className="lg:col-span-4">
            <div className="lg:sticky lg:top-32">
              <p
                data-bg-field="whyShop.eyebrow"
                className="mb-2 inline-flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.16em] text-brand-600 sm:text-[11px]"
              >
                <span className="h-px w-5 bg-brand-600" aria-hidden="true" />
                {content.whyShop.eyebrow}
              </p>
              <h2
                data-bg-field="whyShop.title"
                className="font-display text-section font-bold tracking-tight text-ink-900"
              >
                {content.whyShop.title}
              </h2>
              <p
                data-bg-field="whyShop.intro"
                className="mt-3 max-w-md text-[13.5px] leading-relaxed text-ink-500"
              >
                {content.whyShop.intro}
              </p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <Link
                  href={content.whyShop.primaryHref || '/contact'}
                  data-bg-field="whyShop.primaryLabel"
                  className="btn-glow ripple-effect group inline-flex h-11 items-center gap-2 rounded-lg bg-ink-900 px-5 text-[13px] font-semibold text-white transition-colors hover:bg-brand-600"
                >
                  {content.whyShop.primaryLabel}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
                {whatsappHref && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-bg-field="whyShop.whatsappLabel"
                    className="inline-flex h-11 items-center gap-2 rounded-lg border border-ink-200 bg-white px-5 text-[13px] font-semibold text-ink-900 transition-colors hover:border-brand-300 hover:text-brand-700"
                  >
                    <MessageCircle className="h-4 w-4 text-brand-600" />
                    {content.whyShop.whatsappLabel}
                  </a>
                )}
              </div>
            </div>
          </Reveal>

          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-8">
            {content.whyShop.items.slice(0, 6).map((item, idx) => {
              const Icon = whyIcons[idx % whyIcons.length];
              return (
                <Reveal key={`${item.title}-${idx}`} delay={Math.min(idx, 5) * 0.05} className="h-full">
                  <div className="group relative h-full overflow-hidden rounded-xl border border-ink-100 bg-white p-4 transition-all duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-[0_18px_36px_-24px_rgba(91,46,145,0.22)] sm:p-5">
                    <span
                      aria-hidden="true"
                      className="absolute right-4 top-3 select-none font-display text-[26px] font-bold leading-none text-brand-600/[0.08]"
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600 transition-colors duration-300 group-hover:bg-brand-600 group-hover:text-white">
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    <h3
                      data-bg-field={`whyShop.items.${idx}.title`}
                      className="font-display text-[14.5px] font-bold leading-snug text-ink-900 sm:text-[15.5px]"
                    >
                      {item.title}
                    </h3>
                    <p
                      data-bg-field={`whyShop.items.${idx}.body`}
                      className="mt-1.5 text-[12.5px] leading-relaxed text-ink-500"
                    >
                      {item.body}
                    </p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>
      </BuilderSection>

      {/* ============================= TESTIMONIALS ============================= */}
      <BuilderSection {...builderSectionProps('testimonials')}>
      {testimonials.length > 0 && (
        <section className="w-full bg-[#FAF8FD] py-10 sm:py-14">
          <div className="mx-auto max-w-container px-4 sm:px-6 lg:px-10">
            <SectionHeading
              eyebrow={content.testimonials.eyebrow}
              title={content.testimonials.title}
              fieldBase="testimonials"
            />
            <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
              {testimonials.map((t, idx) => (
                <Tilt3DCard
                  key={t.id}
                  reveal
                  delay={Math.min(idx, 5) * 0.06}
                  intensity={7}
                  className="relative h-full rounded-2xl border border-ink-100 bg-white p-5 transition-shadow duration-300 hover:shadow-[0_24px_44px_-26px_rgba(91,46,145,0.34)]"
                >
                  <figure
                    data-bg-entity={`testimonial:${t.id}`}
                    className="relative flex h-full flex-col [transform-style:preserve-3d]"
                  >
                    <Quote
                      className="absolute right-4 top-4 h-8 w-8 text-brand-600/10 [transform:translateZ(26px)]"
                      aria-hidden="true"
                    />
                    <div className="mb-3 flex gap-0.5 text-champagne_gold">
                      {Array.from({ length: Math.max(1, Math.min(5, t.rating)) }).map((_, i) => (
                        <Star key={i} className="h-4 w-4 fill-current" />
                      ))}
                    </div>
                    <blockquote className="text-[13.5px] leading-relaxed text-ink-700">
                      &ldquo;{t.quote}&rdquo;
                    </blockquote>
                    <figcaption className="mt-4 flex items-center gap-2.5 text-[13px]">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 font-display text-[13px] font-bold text-brand-700">
                        {(t.author_name || '?').trim().charAt(0).toUpperCase()}
                      </span>
                      <span>
                        <span className="block font-semibold leading-tight text-ink-900">
                          {t.author_name}
                        </span>
                        {t.author_role && (
                          <span className="text-[12px] text-ink-500">{t.author_role}</span>
                        )}
                      </span>
                    </figcaption>
                  </figure>
                </Tilt3DCard>
              ))}
            </div>
          </div>
        </section>
      )}
      </BuilderSection>

      {/* ============================= SOCIAL ============================= */}
      <BuilderSection {...builderSectionProps('social')}>
      {socialPosts.length > 0 && (
        <section className="mx-auto max-w-container px-4 py-10 sm:px-6 sm:py-14 lg:px-10">
          <SectionHeading
            eyebrow={content.social.eyebrow}
            title={content.social.title}
            fieldBase="social"
          />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {socialPosts.map((post, idx) => (
              <motion.a
                key={post.id}
                href={post.link_url || settings.social_instagram || '#'}
                target={post.link_url || settings.social_instagram ? '_blank' : undefined}
                rel="noopener noreferrer"
                data-bg-entity={`social:${post.id}`}
                initial={reduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.4, delay: Math.min(idx, 7) * 0.05, ease: EASE_OUT }}
                className="group relative aspect-square overflow-hidden rounded-xl border border-ink-100 bg-ink-50"
              >
                <Image
                  src={post.image_url}
                  alt={post.caption || `${settings.site_name} social post`}
                  fill
                  sizes="(max-width: 768px) 50vw, 25vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
                {post.caption && (
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-900/80 to-transparent p-3 opacity-0 transition-opacity group-hover:opacity-100">
                    <p className="text-[12px] text-white line-clamp-2">{post.caption}</p>
                  </div>
                )}
              </motion.a>
            ))}
          </div>
        </section>
      )}
      </BuilderSection>

      {/* ============================= NEWSLETTER ============================= */}
      <BuilderSection {...builderSectionProps('newsletter')}>
      <section className="mx-auto max-w-container px-4 pb-10 sm:px-6 lg:px-10 lg:pb-14">
        <Reveal>
          <div className="relative overflow-hidden rounded-2xl bg-brand-50 px-5 py-8 ring-1 ring-brand-100 sm:px-8 sm:py-10 lg:px-12">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-brand-500/15 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 left-1/4 h-56 w-56 rounded-full bg-white/70 blur-3xl"
            />
            <div className="relative grid items-center gap-6 lg:grid-cols-[minmax(0,1fr)_240px]">
              <div>
                <p
                  data-bg-field="newsletter.eyebrow"
                  className="mb-2 inline-flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.16em] text-brand-700 sm:text-[11px]"
                >
                  <span className="h-px w-5 bg-brand-600" aria-hidden="true" />
                  {content.newsletter.eyebrow}
                </p>
                <h2
                  data-bg-field="newsletter.title"
                  className="font-display text-section font-bold tracking-tight text-ink-900"
                >
                  {content.newsletter.title}
                </h2>
                <p
                  data-bg-field="newsletter.body"
                  className="mt-2.5 max-w-xl text-[13.5px] leading-relaxed text-ink-600 sm:text-[14px]"
                >
                  {content.newsletter.body}
                </p>
                <div className="mt-5">
                  <NewsletterForm
                    placeholder={content.newsletter.placeholder}
                    buttonText={content.newsletter.buttonText}
                    consentLabel={content.newsletter.consentLabel}
                    successText={content.newsletter.successText}
                  />
                </div>
              </div>

              <div className="relative mx-auto hidden h-[180px] w-[230px] lg:block" aria-hidden="true">
                <div className="hero-float absolute left-1/2 top-1/2 flex h-[140px] w-[196px] -translate-x-1/2 -translate-y-1/2 flex-col rounded-2xl border border-ink-100 bg-white p-4 shadow-[0_28px_50px_-24px_rgba(91,46,145,0.3)] [transform:translate(-50%,-50%)_rotate(-5deg)]">
                  <div className="flex items-center justify-between">
                    <span
                      data-bg-field="newsletter.mockupEyebrow"
                      className="text-[9px] font-bold uppercase tracking-[0.16em] text-brand-600"
                    >
                      {content.newsletter.mockupEyebrow}
                    </span>
                    <Sparkles className="h-3.5 w-3.5 text-brand-500" />
                  </div>
                  <div className="mt-4 flex items-center gap-2.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white">
                      <Mail className="h-5 w-5" />
                    </span>
                    <div>
                      <p
                        data-bg-field="newsletter.mockupTitle"
                        className="font-display text-[12.5px] font-bold leading-tight text-ink-900"
                      >
                        {content.newsletter.mockupTitle}
                      </p>
                      <p
                        data-bg-field="newsletter.mockupNote"
                        className="mt-0.5 text-[10px] text-ink-500"
                      >
                        {content.newsletter.mockupNote}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 h-2 w-2/3 rounded-full bg-ink-100" />
                  <div className="mt-1.5 h-2 w-1/2 rounded-full bg-ink-100" />
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
      </BuilderSection>

      {/* ============================= SUPPORT STRIP ============================= */}
      <BuilderSection {...builderSectionProps('support')}>
      <section className="mx-auto max-w-container px-4 pb-12 sm:px-6 lg:px-10 lg:pb-16">
        <Reveal>
          <div className="relative overflow-hidden rounded-2xl bg-ink-900 px-5 py-7 text-white sm:px-8 sm:py-9 lg:px-10">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-14 -top-20 h-64 w-64 rounded-full bg-brand-600/40 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-brand-500/15 blur-3xl"
            />
            <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div className="max-w-xl">
                <p
                  data-bg-field="support.eyebrow"
                  className="mb-2 inline-flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.16em] text-brand-300"
                >
                  <BadgeCheck className="h-3.5 w-3.5" />
                  {content.support.eyebrow}
                </p>
                <h2
                  data-bg-field="support.title"
                  className="font-display text-[22px] font-bold leading-tight tracking-tight sm:text-[27px]"
                >
                  {content.support.title}
                </h2>
                <p
                  data-bg-field="support.body"
                  className="mt-2 text-[13px] leading-relaxed text-white/65 sm:text-[13.5px]"
                >
                  {content.support.body}
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row md:shrink-0">
                <Link
                  href={content.support.primaryHref || '/contact'}
                  data-bg-field="support.primaryLabel"
                  className="group inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-white px-5 text-[13px] font-semibold text-ink-900 transition-colors hover:bg-brand-500 hover:text-white"
                >
                  {content.support.primaryLabel}
                  <ArrowUpRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </Link>
                {whatsappHref && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-bg-field="support.whatsappLabel"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/5 px-5 text-[13px] font-semibold text-white transition-colors hover:bg-white/15"
                  >
                    <MessageCircle className="h-4 w-4" />
                    {content.support.whatsappLabel}
                  </a>
                )}
              </div>
            </div>
          </div>
        </Reveal>
      </section>
      </BuilderSection>
    </div>
  );
}
