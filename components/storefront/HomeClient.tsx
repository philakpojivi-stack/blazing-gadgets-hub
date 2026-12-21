'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  BadgeCheck,
  BatteryCharging,
  Headphones,
  Heart,
  Laptop,
  MessageCircle,
  Package,
  Quote,
  RefreshCcw,
  Router,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Truck,
  Watch,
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
import type { HomepageContent, TrustBadge } from '@/lib/storefront-content';
import { ProductCard } from '@/components/storefront/ProductCard';
import { NewsletterForm } from '@/components/storefront/NewsletterForm';

interface HomeClientProps {
  settings: SiteSettings;
  slides: HeroSlide[];
  categories: Category[];
  featured: Product[];
  newArrivals: Product[];
  bestSellers: Product[];
  deals: Product[];
  promoBanner: PromoBanner | null;
  testimonials: Testimonial[];
  socialPosts: SocialPost[];
  content: HomepageContent;
}

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

const TRUST_ICONS = {
  truck: Truck,
  shield: ShieldCheck,
  refresh: RefreshCcw,
  award: Sparkles,
  globe: Package,
} as const;

function CategoryIcon({ slug, className }: { slug: string; className?: string }) {
  if (/laptop|computer/.test(slug)) return <Laptop className={className} />;
  if (/phone|tablet/.test(slug)) return <Smartphone className={className} />;
  if (/power|solar|energy/.test(slug)) return <BatteryCharging className={className} />;
  if (/audio|wearable/.test(slug)) return <Headphones className={className} />;
  if (/storage|network|connect|accessor/.test(slug)) return <Router className={className} />;
  if (/smart|home|entertain/.test(slug)) return <Watch className={className} />;
  return <Sparkles className={className} />;
}

function TrustBadgeIcon({ icon }: { icon: TrustBadge['icon'] }) {
  const Icon = TRUST_ICONS[icon] || ShieldCheck;
  return <Icon className="w-[18px] h-[18px]" />;
}

function Reveal({
  children,
  delay = 0,
  y = 22,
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
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.55, delay, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}

function SectionHeading({
  eyebrow,
  title,
  linkLabel,
  linkHref,
}: {
  eyebrow: string;
  title: string;
  linkLabel?: string;
  linkHref?: string;
}) {
  return (
    <Reveal className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 mb-7">
      <div>
        <p className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-royal_purple mb-2">
          <span className="w-5 h-px bg-champagne_gold" aria-hidden="true" />
          {eyebrow}
        </p>
        <h2 className="font-display font-extrabold text-[28px] sm:text-[32px] lg:text-[36px] leading-tight tracking-tight text-text-primary">
          {title}
        </h2>
      </div>
      {linkLabel && linkHref && (
        <Link
          href={linkHref}
          className="group shrink-0 inline-flex items-center gap-1.5 text-[14px] font-semibold text-royal_purple hover:underline underline-offset-4"
        >
          {linkLabel}
          <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
        </Link>
      )}
    </Reveal>
  );
}

function ProductGridSection({
  eyebrow,
  title,
  linkLabel,
  linkHref,
  products,
  emptyText,
  settings,
  shopLinkLabel,
  id,
}: {
  eyebrow: string;
  title: string;
  linkLabel: string;
  linkHref: string;
  products: Product[];
  emptyText: string;
  settings: SiteSettings;
  shopLinkLabel: string;
  id?: string;
}) {
  return (
    <section id={id} className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-10 lg:py-14">
      <SectionHeading eyebrow={eyebrow} title={title} linkLabel={linkLabel} linkHref={linkHref} />
      {products.length === 0 ? (
        <Reveal>
          <div className="rounded-2xl border border-dashed border-royal_purple/20 bg-background-lavender px-6 py-10 text-center">
            <p className="text-[14px] text-text-secondary max-w-lg mx-auto">{emptyText}</p>
            <Link
              href="/products"
              className="inline-block mt-4 text-[14px] font-semibold text-royal_purple hover:underline"
            >
              {shopLinkLabel} →
            </Link>
          </div>
        </Reveal>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5 lg:gap-6">
          {products.map((product, idx) => (
            <ProductCard
              key={product.id}
              product={product}
              index={idx}
              currencySymbol={settings.currency_symbol}
              currencyCode={settings.currency_code}
              priority={idx < 2}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export function HomeClient({
  settings,
  slides,
  categories,
  featured,
  newArrivals,
  bestSellers,
  deals,
  promoBanner,
  testimonials,
  socialPosts,
  content,
}: HomeClientProps) {
  const [activeSlide, setActiveSlide] = useState(0);
  const reduceMotion = useReducedMotion();
  const topCategories = categories.filter((c) => !c.parent_id);
  const realBestSellers = bestSellers.filter((p) => (p.total_orders || 0) > 0);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [slides.length]);

  const slide = slides.length > 0 ? slides[Math.min(activeSlide, slides.length - 1)] : null;

  return (
    <div className="overflow-hidden">
      {/* HERO */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#F4EFFA] via-white to-[#FBF5E8]">
        {/* Decorative background */}
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="absolute inset-0 hero-grid-pattern opacity-70" />
          <div className="absolute -top-24 -right-24 w-[420px] h-[420px] rounded-full bg-royal_purple/10 blur-3xl animate-float-slow" />
          <div className="absolute bottom-[-140px] left-[-80px] w-[360px] h-[360px] rounded-full bg-champagne_gold/15 blur-3xl animate-float-slower" />
          <div className="absolute top-1/3 right-1/3 w-40 h-40 rounded-full bg-champagne_gold/10 blur-2xl animate-float-slow" />
        </div>

        {slide ? (
          <div className="relative">
            {slide.image_url && (
              <div className="absolute inset-0">
                <Image
                  src={slide.image_url}
                  alt={slide.image_alt || slide.heading}
                  fill
                  className="object-cover"
                  priority
                />
                <div className="absolute inset-0 bg-gradient-to-r from-white via-white/90 to-white/40" />
              </div>
            )}
            <div className="relative max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-16 lg:py-28">
              <AnimatePresence mode="wait">
                <motion.div
                  key={slide.id || activeSlide}
                  initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -16 }}
                  transition={{ duration: 0.5, ease: EASE_OUT }}
                  className="max-w-2xl"
                >
                  {slide.eyebrow && (
                    <p className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/80 backdrop-blur border border-royal_purple/15 text-[11px] font-semibold uppercase tracking-[0.12em] text-royal_purple mb-4">
                      <span className="w-1.5 h-1.5 rounded-full bg-champagne_gold animate-pulse" />
                      {slide.eyebrow}
                    </p>
                  )}
                  <h1 className="font-display font-extrabold text-hero text-text-primary mb-5 tracking-tight">
                    {slide.heading}
                  </h1>
                  {slide.subheading && (
                    <p className="text-[16px] lg:text-[18px] text-text-secondary leading-relaxed mb-8 max-w-2xl">
                      {slide.subheading}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-3">
                    <Link
                      href={slide.cta_link || '/products'}
                      className="group inline-flex items-center gap-2 h-13 px-7 rounded-xl bg-royal_purple hover:bg-royal_purple-hover text-white font-semibold text-[15px] shadow-lg shadow-royal_purple/20 hover:shadow-xl hover:shadow-royal_purple/25 hover:-translate-y-0.5 active:translate-y-0 transition-all"
                    >
                      {slide.cta_text || 'Shop Now'}
                      <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                    </Link>
                    <Link
                      href={slide.secondary_cta_link || '/categories'}
                      className="inline-flex items-center h-13 px-7 rounded-xl border border-royal_purple/30 bg-white/90 backdrop-blur text-royal_purple font-semibold text-[15px] hover:bg-royal_purple-soft hover:-translate-y-0.5 transition-all"
                    >
                      {slide.secondary_cta_text || 'Explore Categories'}
                    </Link>
                  </div>
                  {slides.length > 1 && (
                    <div className="flex gap-2 mt-8">
                      {slides.map((s, idx) => (
                        <button
                          key={s.id || idx}
                          type="button"
                          onClick={() => setActiveSlide(idx)}
                          aria-label={`Show slide ${idx + 1}`}
                          className={`h-2 rounded-full transition-all cursor-pointer ${
                            idx === activeSlide
                              ? 'w-8 bg-royal_purple'
                              : 'w-2 bg-royal_purple/25 hover:bg-royal_purple/50'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        ) : (
          <div className="relative max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-14 lg:py-24 grid lg:grid-cols-2 gap-12 lg:gap-10 items-center">
            <motion.div
              initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE_OUT }}
            >
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-royal_purple/15 text-[12px] font-semibold text-royal_purple mb-5 shadow-sm">
                <span className="w-1.5 h-1.5 rounded-full bg-champagne_gold animate-pulse" />
                {content.hero.eyebrow || settings.tagline}
              </span>
              <h1 className="font-display font-extrabold text-hero text-text-primary mb-5 tracking-tight text-balance">
                {content.hero.title}{' '}
                <span className="relative inline-block text-royal_purple">
                  {content.hero.titleHighlight}
                  <motion.span
                    aria-hidden="true"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.7, delay: 0.35, ease: EASE_OUT }}
                    className="absolute left-0 right-0 -bottom-1 h-[6px] origin-left rounded-full bg-gradient-to-r from-champagne_gold/80 via-champagne_gold/40 to-transparent"
                  />
                </span>
              </h1>
              <p className="text-[16px] lg:text-[18px] text-text-secondary leading-relaxed mb-8 max-w-xl">
                {content.hero.description}
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href={content.hero.primaryHref || '/products'}
                  className="group inline-flex items-center gap-2 h-13 px-7 rounded-xl bg-royal_purple hover:bg-royal_purple-hover text-white font-semibold text-[15px] shadow-lg shadow-royal_purple/20 hover:shadow-xl hover:shadow-royal_purple/25 hover:-translate-y-0.5 active:translate-y-0 transition-all"
                >
                  {content.hero.primaryLabel}
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </Link>
                <Link
                  href={content.hero.secondaryHref || '#categories'}
                  className="inline-flex items-center h-13 px-7 rounded-xl border border-royal_purple/30 bg-white/90 backdrop-blur text-royal_purple font-semibold text-[15px] hover:bg-royal_purple-soft hover:-translate-y-0.5 transition-all"
                >
                  {content.hero.secondaryLabel}
                </Link>
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-8 text-[13px] text-text-secondary">
                {content.hero.highlights.map((highlight, idx) => (
                  <motion.span
                    key={`${highlight}-${idx}`}
                    initial={reduceMotion ? { opacity: 1 } : { opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.35, delay: 0.35 + idx * 0.08 }}
                    className="inline-flex items-center gap-1.5"
                  >
                    <CheckMark /> {highlight}
                  </motion.span>
                ))}
              </div>
            </motion.div>

            <motion.div
              initial={reduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.12, ease: EASE_OUT }}
              className="relative hidden sm:block"
              aria-hidden="true"
            >
              <motion.div
                animate={reduceMotion ? undefined : { y: [0, -8, 0] }}
                transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
                className="relative"
              >
                <div className="relative bg-white/95 backdrop-blur rounded-3xl border border-border-subtle shadow-card p-6 lg:p-8">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <p className="text-[12px] font-semibold uppercase tracking-wide text-text-secondary">
                        {content.hero.panelEyebrow}
                      </p>
                      <p className="font-display font-bold text-[18px]">{content.hero.panelTitle}</p>
                    </div>
                    <motion.span
                      animate={reduceMotion ? undefined : { rotate: [0, 8, 0] }}
                      transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
                      className="w-10 h-10 rounded-xl bg-champagne_gold-soft flex items-center justify-center text-champagne_gold"
                    >
                      <Sparkles className="w-5 h-5" />
                    </motion.span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {content.hero.panelItems.map((item, idx) => {
                      const PanelIcon = [Laptop, Smartphone, BatteryCharging, Headphones][idx % 4];
                      return (
                        <motion.div
                          key={`${item.title}-${idx}`}
                          initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.4, delay: 0.25 + idx * 0.09 }}
                          whileHover={reduceMotion ? undefined : { y: -3 }}
                          className="rounded-2xl bg-soft_lavender_grey/80 p-4 flex flex-col gap-2.5 border border-transparent hover:border-royal_purple/15 hover:bg-royal_purple-soft/60 transition-colors"
                        >
                          <span className="w-9 h-9 rounded-lg bg-white flex items-center justify-center text-royal_purple shadow-sm">
                            <PanelIcon className="w-[18px] h-[18px]" />
                          </span>
                          <div>
                            <p className="text-[13px] font-semibold text-text-primary leading-snug">
                              {item.title}
                            </p>
                            <p className="text-[11px] text-text-secondary mt-0.5">{item.sub}</p>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                  <div className="mt-5 flex items-center gap-2 rounded-xl bg-royal_purple-soft px-4 py-3 text-[12px] font-medium text-royal_purple">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    {content.hero.panelNote}
                  </div>
                </div>
              </motion.div>
              <div className="absolute -top-4 -right-4 w-24 h-24 rounded-full bg-champagne_gold/20 blur-xl -z-10 animate-float-slow" />
              <div className="absolute -bottom-6 -left-5 w-32 h-32 rounded-3xl bg-royal_purple/10 blur-xl -z-10 animate-float-slower" />
              <motion.div
                initial={reduceMotion ? { opacity: 1 } : { opacity: 0, x: -14 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.5, delay: 0.6 }}
                className="absolute -left-6 top-10 bg-white rounded-xl border border-border-subtle shadow-card px-3.5 py-2.5 flex items-center gap-2"
              >
                <span className="w-8 h-8 rounded-lg bg-royal_purple-soft text-royal_purple flex items-center justify-center">
                  <Truck className="w-4 h-4" />
                </span>
                <span className="text-[12px] font-semibold text-text-primary leading-tight">
                  Nationwide
                  <br />
                  delivery
                </span>
              </motion.div>
              {settings.pay_on_delivery_enabled !== false && settings.whatsapp_number && (
                <motion.div
                  initial={reduceMotion ? { opacity: 1 } : { opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.5, delay: 0.75 }}
                  className="absolute -right-4 bottom-12 bg-white rounded-xl border border-border-subtle shadow-card px-3.5 py-2.5 flex items-center gap-2"
                >
                  <span className="w-8 h-8 rounded-lg bg-champagne_gold-soft text-[#8a6d12] flex items-center justify-center">
                    <BadgeCheck className="w-4 h-4" />
                  </span>
                  <span className="text-[12px] font-semibold text-text-primary leading-tight">
                    Pay on Delivery
                    <br />
                    available
                  </span>
                </motion.div>
              )}
            </motion.div>
          </div>
        )}
      </section>

      {/* TRUST BADGES */}
      <section className="border-y border-border-subtle bg-white">
        <div className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-5 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {content.trustBadges.map((badge, idx) => (
            <motion.div
              key={badge.label}
              initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.35, delay: idx * 0.06, ease: EASE_OUT }}
              className="group flex items-center gap-2.5 text-[13px] font-medium text-text-primary"
            >
              <span className="w-9 h-9 rounded-xl bg-royal_purple-soft text-royal_purple flex items-center justify-center shrink-0 transition-all duration-200 group-hover:bg-royal_purple group-hover:text-white group-hover:scale-105">
                <TrustBadgeIcon icon={badge.icon} />
              </span>
              <span className="leading-snug">{badge.label}</span>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CATEGORIES */}
      <section id="categories" className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 pt-12 lg:pt-16 pb-4">
        <SectionHeading
          eyebrow={content.categories.eyebrow}
          title={content.categories.title}
          linkLabel={content.categories.linkLabel}
          linkHref="/categories"
        />
        {topCategories.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-royal_purple/20 bg-background-lavender px-6 py-10 text-center text-[14px] text-text-secondary">
            {content.categories.emptyText}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
            {topCategories.slice(0, 6).map((cat, idx) => (
              <motion.div
                key={cat.id}
                initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.45, delay: Math.min(idx, 5) * 0.06, ease: EASE_OUT }}
                whileHover={reduceMotion ? undefined : { y: -5 }}
              >
                <Link
                  href={`/products?category=${cat.slug}`}
                  className="group flex h-full flex-col rounded-2xl border border-border-subtle bg-white p-3.5 hover:border-royal_purple/30 hover:shadow-card-hover transition-all"
                >
                  <div className="relative w-full aspect-[4/3] rounded-xl bg-gradient-to-br from-soft_lavender_grey to-royal_purple-soft/50 overflow-hidden mb-3 flex items-center justify-center">
                    {cat.image_url ? (
                      <Image
                        src={cat.image_url}
                        alt={cat.name}
                        fill
                        sizes="(max-width: 640px) 50vw, 16vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-110"
                      />
                    ) : (
                      <CategoryIcon slug={cat.slug} className="w-9 h-9 text-royal_purple/70 transition-transform duration-300 group-hover:scale-110" />
                    )}
                    <span className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-white/90 backdrop-blur flex items-center justify-center text-royal_purple opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 shadow-sm">
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <p className="font-display font-bold text-[14px] leading-snug text-text-primary group-hover:text-royal_purple transition-colors">
                    {cat.name}
                  </p>
                  {cat.description && (
                    <p className="text-[12px] text-text-secondary mt-1 line-clamp-2 hidden sm:block">
                      {cat.description}
                    </p>
                  )}
                </Link>
              </motion.div>
            ))}
          </div>
        )}
      </section>

      {/* FEATURED PRODUCTS */}
      <ProductGridSection
        id="featured"
        eyebrow={content.featured.eyebrow}
        title={content.featured.title}
        linkLabel={content.featured.linkLabel}
        linkHref="/products"
        products={featured}
        emptyText={content.featured.emptyText}
        settings={settings}
        shopLinkLabel={content.shopLinkLabel}
      />

      {/* DEALS & PROMOTIONS */}
      <section className="relative bg-gradient-to-b from-background-lavender to-white border-y border-border-subtle overflow-hidden">
        <div
          className="pointer-events-none absolute -top-20 right-0 w-72 h-72 rounded-full bg-champagne_gold/10 blur-3xl animate-float-slow"
          aria-hidden="true"
        />
        <div className="relative max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-10 lg:py-14">
          <SectionHeading
            eyebrow={content.deals.eyebrow}
            title={content.deals.title}
            linkLabel={content.deals.linkLabel}
            linkHref="/deals"
          />
          {promoBanner && (
            <Reveal className="mb-6">
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-royal_purple via-[#6A38A6] to-[#3E1E66] text-white p-6 sm:p-9 flex flex-col sm:flex-row sm:items-center gap-5 justify-between shadow-xl shadow-royal_purple/20">
                {promoBanner.image_url && (
                  <Image
                    src={promoBanner.image_url}
                    alt={promoBanner.title}
                    fill
                    className="object-cover opacity-25"
                  />
                )}
                <div
                  className="pointer-events-none absolute -right-10 -top-16 w-56 h-56 rounded-full bg-champagne_gold/25 blur-3xl animate-float-slower"
                  aria-hidden="true"
                />
                <div
                  className="pointer-events-none absolute -left-16 -bottom-20 w-56 h-56 rounded-full bg-white/10 blur-3xl"
                  aria-hidden="true"
                />
                <div className="relative max-w-xl">
                  <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-champagne_gold mb-2">
                    <span className="w-5 h-px bg-champagne_gold" aria-hidden="true" />
                    {content.promo.eyebrow}
                  </p>
                  <h3 className="font-display font-extrabold text-[22px] sm:text-[28px] leading-tight">
                    {promoBanner.title}
                  </h3>
                  {promoBanner.subtitle && (
                    <p className="text-[14px] text-white/80 mt-2 leading-relaxed">
                      {promoBanner.subtitle}
                    </p>
                  )}
                </div>
                {promoBanner.cta_text && promoBanner.cta_link && (
                  <Link
                    href={promoBanner.cta_link}
                    className="group relative shrink-0 inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-white text-royal_purple text-[14px] font-semibold hover:bg-soft_lavender_grey hover:-translate-y-0.5 transition-all shadow-lg"
                  >
                    {promoBanner.cta_text}
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                )}
              </div>
            </Reveal>
          )}
          {deals.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-royal_purple/20 bg-white px-6 py-10 text-center">
              <p className="text-[14px] text-text-secondary max-w-lg mx-auto">{content.deals.emptyText}</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5 lg:gap-6">
              {deals.map((product, idx) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  index={idx}
                  currencySymbol={settings.currency_symbol}
                  currencyCode={settings.currency_code}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* BEST SELLERS (real sales data only) */}
      <ProductGridSection
        eyebrow={content.bestSellers.eyebrow}
        title={content.bestSellers.title}
        linkLabel={content.bestSellers.linkLabel}
        linkHref="/products?sort=popular"
        products={realBestSellers}
        emptyText={content.bestSellers.emptyText}
        settings={settings}
        shopLinkLabel={content.shopLinkLabel}
      />

      {/* NEW ARRIVALS */}
      <ProductGridSection
        eyebrow={content.newArrivals.eyebrow}
        title={content.newArrivals.title}
        linkLabel={content.newArrivals.linkLabel}
        linkHref="/products?sort=newest"
        products={newArrivals}
        emptyText={content.newArrivals.emptyText}
        settings={settings}
        shopLinkLabel={content.shopLinkLabel}
      />

      {/* EVERYDAY TECHNOLOGY SOLUTIONS */}
      <section className="relative bg-soft_lavender_grey/60 border-y border-border-subtle overflow-hidden">
        <div
          className="pointer-events-none absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-royal_purple/8 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-12 lg:py-16">
          <Reveal className="max-w-2xl mb-9">
            <p className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-royal_purple mb-2">
              <span className="w-5 h-px bg-champagne_gold" aria-hidden="true" />
              {content.solutions.eyebrow}
            </p>
            <h2 className="font-display font-extrabold text-[28px] sm:text-[32px] lg:text-[36px] leading-tight tracking-tight mb-3">
              {content.solutions.title}
            </h2>
            <p className="text-[15px] text-text-secondary leading-relaxed">{content.solutions.intro}</p>
          </Reveal>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {content.solutions.items.map((item, idx) => (
              <motion.div
                key={`${item.title}-${idx}`}
                initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.45, delay: Math.min(idx, 4) * 0.08, ease: EASE_OUT }}
                whileHover={reduceMotion ? undefined : { y: -5 }}
                className="h-full"
              >
                <Link
                  href={item.href}
                  className="group relative h-full rounded-2xl bg-white border border-border-subtle p-5 flex flex-col overflow-hidden hover:shadow-card-hover hover:border-royal_purple/25 transition-all"
                >
                  <span
                    className="absolute -right-1 -top-3 font-display font-extrabold text-[64px] leading-none text-royal_purple/[0.06] group-hover:text-royal_purple/10 transition-colors select-none"
                    aria-hidden="true"
                  >
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="relative text-[11px] font-semibold uppercase tracking-wide text-royal_purple mb-2">
                    {item.audience}
                  </span>
                  <h3 className="relative font-display font-bold text-[18px] leading-snug mb-2">
                    {item.title}
                  </h3>
                  <p className="relative text-[13px] text-text-secondary leading-relaxed flex-1">
                    {item.description}
                  </p>
                  <span className="relative mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-royal_purple group-hover:underline">
                    {item.linkLabel}
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                  </span>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* WHY SHOP */}
      <section className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-12 lg:py-16">
        <Reveal className="max-w-2xl mb-9">
          <p className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-royal_purple mb-2">
            <span className="w-5 h-px bg-champagne_gold" aria-hidden="true" />
            {content.whyShop.eyebrow}
          </p>
          <h2 className="font-display font-extrabold text-[28px] sm:text-[32px] lg:text-[36px] leading-tight tracking-tight">
            {content.whyShop.title}
          </h2>
        </Reveal>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {content.whyShop.items.map((item, idx) => (
            <motion.div
              key={`${item.title}-${idx}`}
              initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.4, delay: Math.min(idx, 5) * 0.06, ease: EASE_OUT }}
              whileHover={reduceMotion ? undefined : { y: -4 }}
              className="group rounded-2xl border border-border-subtle bg-white p-5 hover:shadow-card-hover hover:border-royal_purple/20 transition-all"
            >
              <span className="w-10 h-10 rounded-xl bg-royal_purple-soft text-royal_purple flex items-center justify-center mb-3.5 transition-colors group-hover:bg-royal_purple group-hover:text-white">
                {idx % 3 === 0 ? (
                  <ShieldCheck className="w-[18px] h-[18px]" />
                ) : idx % 3 === 1 ? (
                  <Package className="w-[18px] h-[18px]" />
                ) : (
                  <Heart className="w-[18px] h-[18px]" />
                )}
              </span>
              <h3 className="font-display font-bold text-[16px] mb-1.5">{item.title}</h3>
              <p className="text-[14px] text-text-secondary leading-relaxed">{item.body}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* TESTIMONIALS (only real testimonials entered by admin) */}
      {testimonials.length > 0 && (
        <section className="bg-background-lavender border-y border-border-subtle">
          <div className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-12 lg:py-16">
            <SectionHeading eyebrow={content.testimonials.eyebrow} title={content.testimonials.title} />
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {testimonials.map((t, idx) => (
                <motion.figure
                  key={t.id}
                  initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-40px' }}
                  transition={{ duration: 0.45, delay: Math.min(idx, 5) * 0.07, ease: EASE_OUT }}
                  whileHover={reduceMotion ? undefined : { y: -4 }}
                  className="relative rounded-2xl bg-white border border-border-subtle p-5 hover:shadow-card-hover hover:border-royal_purple/20 transition-all"
                >
                  <Quote
                    className="absolute right-4 top-4 w-8 h-8 text-royal_purple/10"
                    aria-hidden="true"
                  />
                  <div className="flex gap-0.5 mb-3 text-champagne_gold">
                    {Array.from({ length: Math.max(1, Math.min(5, t.rating)) }).map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-current" />
                    ))}
                  </div>
                  <blockquote className="text-[14px] text-text-primary leading-relaxed">
                    &ldquo;{t.quote}&rdquo;
                  </blockquote>
                  <figcaption className="mt-4 flex items-center gap-2.5 text-[13px]">
                    <span className="w-8 h-8 rounded-full bg-gradient-to-br from-royal_purple to-[#7B4BB8] text-white flex items-center justify-center font-display font-bold text-[13px] shrink-0">
                      {(t.author_name || '?').trim().charAt(0).toUpperCase()}
                    </span>
                    <span>
                      <span className="font-semibold text-text-primary block leading-tight">
                        {t.author_name}
                      </span>
                      {t.author_role && (
                        <span className="text-text-secondary text-[12px]"> {t.author_role}</span>
                      )}
                    </span>
                  </figcaption>
                </motion.figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* SOCIAL / INSTAGRAM CONTENT */}
      {socialPosts.length > 0 && (
        <section className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-12 lg:py-16">
          <SectionHeading eyebrow={content.social.eyebrow} title={content.social.title} />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {socialPosts.map((post, idx) => (
              <motion.a
                key={post.id}
                href={post.link_url || settings.social_instagram || '#'}
                target={post.link_url || settings.social_instagram ? '_blank' : undefined}
                rel="noopener noreferrer"
                initial={reduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.4, delay: Math.min(idx, 7) * 0.05, ease: EASE_OUT }}
                className="group relative aspect-square rounded-2xl overflow-hidden bg-soft_lavender_grey"
              >
                <Image
                  src={post.image_url}
                  alt={post.caption || 'Blazing Gadgets Hub social post'}
                  fill
                  sizes="(max-width: 768px) 50vw, 25vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
                {post.caption && (
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 opacity-0 group-hover:opacity-100 transition-opacity">
                    <p className="text-[12px] text-white line-clamp-2">{post.caption}</p>
                  </div>
                )}
              </motion.a>
            ))}
          </div>
        </section>
      )}

      {/* NEWSLETTER */}
      <section className="bg-royal_purple-soft/70 border-t border-border-subtle">
        <div className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-12 lg:py-16">
          <Reveal>
            <div className="relative overflow-hidden rounded-3xl bg-white border border-border-subtle shadow-card px-5 sm:px-10 py-10 lg:py-12 text-center">
              <div
                className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-champagne_gold/15 blur-3xl animate-float-slow"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute -bottom-24 -left-16 w-64 h-64 rounded-full bg-royal_purple/10 blur-3xl animate-float-slower"
                aria-hidden="true"
              />
              <div className="relative">
                <p className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-royal_purple mb-2">
                  <span className="w-5 h-px bg-champagne_gold" aria-hidden="true" />
                  {content.newsletter.eyebrow}
                </p>
                <h2 className="font-display font-extrabold text-[28px] sm:text-[32px] leading-tight mb-3">
                  {content.newsletter.title}
                </h2>
                <p className="text-[15px] text-text-secondary max-w-xl mx-auto mb-7">
                  {content.newsletter.body}
                </p>
                <NewsletterForm
                  placeholder={content.newsletter.placeholder}
                  buttonText={content.newsletter.buttonText}
                  consentLabel={content.newsletter.consentLabel}
                  successText={content.newsletter.successText}
                />
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Support strip */}
      <section className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-10">
        <Reveal>
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-text-primary via-[#2A2033] to-[#3E1E66] text-white p-6 sm:p-9 flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-xl shadow-royal_purple/10">
            <div
              className="pointer-events-none absolute -right-12 -top-16 w-56 h-56 rounded-full bg-royal_purple/40 blur-3xl animate-float-slow"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -bottom-20 left-1/3 w-48 h-48 rounded-full bg-champagne_gold/15 blur-3xl"
              aria-hidden="true"
            />
            <div className="relative max-w-xl">
              <h2 className="font-display font-extrabold text-[22px] sm:text-[26px] mb-1.5">
                {content.support.title}
              </h2>
              <p className="text-[14px] text-white/70 leading-relaxed">{content.support.body}</p>
            </div>
            <div className="relative flex flex-wrap gap-3">
              <Link
                href={content.support.primaryHref || '/contact'}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-white text-royal_purple hover:bg-soft_lavender_grey text-[14px] font-semibold hover:-translate-y-0.5 transition-all"
              >
                {content.support.primaryLabel}
                <ArrowRight className="w-4 h-4" />
              </Link>
              {settings.whatsapp_number && (
                <a
                  href={`https://wa.me/${settings.whatsapp_number.replace(/\D/g, '').replace(/^0/, '234')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-[14px] font-semibold hover:-translate-y-0.5 transition-all"
                >
                  <MessageCircle className="w-4 h-4" />
                  {content.support.whatsappLabel}
                </a>
              )}
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}

function CheckMark() {
  return (
    <span className="w-4 h-4 rounded-full bg-royal_purple-soft text-royal_purple inline-flex items-center justify-center text-[10px] font-bold shrink-0">
      ✓
    </span>
  );
}
