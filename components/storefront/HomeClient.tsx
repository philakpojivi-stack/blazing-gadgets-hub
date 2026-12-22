'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BatteryCharging,
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  LayoutGrid,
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
import type { HomepageContent, SolutionItem, TrustBadge } from '@/lib/storefront-content';
import { ProductCard } from '@/components/storefront/ProductCard';
import { NewsletterForm } from '@/components/storefront/NewsletterForm';
import { Hero3DScene } from '@/components/storefront/Hero3DScene';
import { CategoryIcon } from '@/components/storefront/CategoryIcon';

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

const NEED_THEMES = [
  {
    card: 'border-white/10 bg-[linear-gradient(145deg,#4A2478_0%,#5B2E91_55%,#351A5A_100%)] text-white shadow-[0_24px_44px_-24px_rgba(62,29,107,0.75)]',
    eyebrow: 'text-champagne_gold',
    title: 'text-white',
    body: 'text-white/70',
    link: 'text-white',
    icon: 'border border-white/15 bg-white/10 text-champagne_gold',
    orb: 'bg-champagne_gold/25',
    number: 'text-white',
  },
  {
    card: 'border-[#E3D6F5] bg-[linear-gradient(145deg,#FFFFFF_0%,#F0E6FF_100%)] shadow-[0_20px_40px_-28px_rgba(62,29,107,0.45)]',
    eyebrow: 'text-royal_purple',
    title: 'text-text-primary',
    body: 'text-text-secondary',
    link: 'text-royal_purple',
    icon: 'bg-royal_purple text-white shadow-[0_10px_18px_-10px_rgba(91,46,145,0.75)]',
    orb: 'bg-royal_purple/15',
    number: 'text-royal_purple',
  },
  {
    card: 'border-champagne_gold/35 bg-[linear-gradient(145deg,#FFFDF7_0%,#F8EFD3_100%)] shadow-[0_20px_40px_-28px_rgba(138,107,23,0.35)]',
    eyebrow: 'text-[#7C6116]',
    title: 'text-text-primary',
    body: 'text-text-secondary',
    link: 'text-royal_purple',
    icon: 'bg-[#2C1748] text-champagne_gold',
    orb: 'bg-champagne_gold/30',
    number: 'text-[#7C6116]',
  },
  {
    card: 'border-white/10 bg-[linear-gradient(145deg,#241338_0%,#3D1E67_100%)] text-white shadow-[0_24px_44px_-24px_rgba(31,27,36,0.75)]',
    eyebrow: 'text-champagne_gold',
    title: 'text-white',
    body: 'text-white/70',
    link: 'text-white',
    icon: 'bg-champagne_gold text-[#241338]',
    orb: 'bg-[#7A45BE]/45',
    number: 'text-white',
  },
] as const;

const SHELF_TONES = {
  lavender: {
    wrap: 'border border-[#E6DAF6] bg-[linear-gradient(135deg,#FBF8FF_0%,#F0E6FF_58%,#FBF7FF_100%)]',
    light: false,
  },
  purple: {
    wrap: 'border border-white/10 bg-[linear-gradient(125deg,#2B144B_0%,#45206F_38%,#5B2E91_68%,#311850_100%)] shadow-[0_34px_70px_-38px_rgba(62,29,107,0.85)]',
    light: true,
  },
  light: {
    wrap: 'border border-[#EAE2F4] bg-white shadow-[0_24px_50px_-38px_rgba(62,29,107,0.4)]',
    light: false,
  },
} as const;

interface HeroItem {
  key: string;
  eyebrow: string;
  title: string;
  highlight: string;
  description: string;
  ctaText: string;
  ctaLink: string;
  secondaryText: string;
  secondaryLink: string;
  slide: HeroSlide | null;
}

function TrustBadgeIcon({ icon }: { icon: TrustBadge['icon'] }) {
  const Icon = TRUST_ICONS[icon] || ShieldCheck;
  return <Icon className="h-[18px] w-[18px]" aria-hidden="true" />;
}

function solutionIcon(item: SolutionItem) {
  const text = `${item.title} ${item.audience} ${item.href}`.toLowerCase();
  if (/study|student|laptop|campus/.test(text)) return Laptop;
  if (/remote|work|connect|network/.test(text)) return Router;
  if (/power|solar|backup|charg/.test(text)) return BatteryCharging;
  if (/entertain|smart|family|tv|home/.test(text)) return Tv;
  return Sparkles;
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
  light = false,
}: {
  eyebrow: string;
  title: string;
  linkLabel?: string;
  linkHref?: string;
  light?: boolean;
}) {
  return (
    <Reveal className="mb-5 flex flex-col gap-3 sm:mb-7 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <p
          className={`mb-2 inline-flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.16em] sm:text-[11px] ${
            light ? 'text-champagne_gold' : 'text-royal_purple'
          }`}
        >
          <span className="h-px w-5 bg-champagne_gold" aria-hidden="true" />
          {eyebrow}
        </p>
        <h2
          className={`font-display text-[24px] font-extrabold leading-tight tracking-tight sm:text-[30px] lg:text-[34px] ${
            light ? 'text-white' : 'text-text-primary'
          }`}
        >
          {title}
        </h2>
      </div>
      {linkLabel && linkHref && (
        <Link
          href={linkHref}
          className={`group inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-[12px] font-semibold transition-all sm:text-[12.5px] ${
            light
              ? 'bg-white text-royal_purple shadow-[0_10px_24px_-14px_rgba(0,0,0,0.5)] hover:bg-champagne_gold hover:text-[#241338]'
              : 'border border-royal_purple/15 bg-white text-royal_purple shadow-[0_8px_20px_-14px_rgba(62,29,107,0.5)] hover:bg-royal_purple hover:text-white'
          }`}
        >
          {linkLabel}
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
        </Link>
      )}
    </Reveal>
  );
}

function ProductShelf({
  id,
  eyebrow,
  title,
  linkLabel,
  linkHref,
  products,
  emptyText,
  settings,
  tone,
  shopLinkLabel,
  promoBanner,
  promoEyebrow,
}: {
  id?: string;
  eyebrow: string;
  title: string;
  linkLabel: string;
  linkHref: string;
  products: Product[];
  emptyText: string;
  settings: SiteSettings;
  tone: keyof typeof SHELF_TONES;
  shopLinkLabel?: string;
  promoBanner?: PromoBanner | null;
  promoEyebrow?: string;
}) {
  const theme = SHELF_TONES[tone];
  const isPurple = tone === 'purple';

  return (
    <section id={id} className="mx-auto max-w-container px-3 pt-8 sm:px-6 sm:pt-10 lg:px-10 lg:pt-14">
      <div className={`relative overflow-hidden rounded-[1.75rem] p-3 sm:rounded-[2rem] sm:p-6 lg:p-8 ${theme.wrap}`}>
        {isPurple && (
          <>
            <div
              aria-hidden="true"
              className="hero-grid-light pointer-events-none absolute inset-0"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-champagne_gold/20 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-28 left-1/4 h-64 w-64 rounded-full bg-[#9A63E0]/30 blur-3xl"
            />
          </>
        )}
        {tone === 'lavender' && (
          <>
            <div
              aria-hidden="true"
              className="dotted-field pointer-events-none absolute inset-0 opacity-60"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-champagne_gold/20 blur-3xl"
            />
          </>
        )}

        <div className="relative">
          <SectionHeading
            eyebrow={eyebrow}
            title={title}
            linkLabel={linkLabel}
            linkHref={linkHref}
            light={isPurple}
          />

          {promoBanner && (
            <Reveal className="mb-5">
              <div className="relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-white/15 bg-white/[0.08] p-4 backdrop-blur sm:flex-row sm:items-center sm:p-6">
                {promoBanner.image_url && (
                  <Image
                    src={promoBanner.image_url}
                    alt={promoBanner.title}
                    fill
                    sizes="(max-width: 1024px) 100vw, 1300px"
                    className="object-cover opacity-20"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-8 -top-12 h-44 w-44 rounded-full bg-champagne_gold/25 blur-3xl"
                />
                <div className="relative max-w-xl">
                  <p className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-champagne_gold">
                    <span className="h-px w-4 bg-champagne_gold" aria-hidden="true" />
                    {promoEyebrow || 'Limited Offer'}
                  </p>
                  <h3 className="mt-1.5 font-display text-[19px] font-extrabold leading-tight text-white sm:text-[24px]">
                    {promoBanner.title}
                  </h3>
                  {promoBanner.subtitle && (
                    <p className="mt-1.5 text-[13px] leading-relaxed text-white/75">
                      {promoBanner.subtitle}
                    </p>
                  )}
                </div>
                {promoBanner.cta_text && promoBanner.cta_link && (
                  <Link
                    href={promoBanner.cta_link}
                    className="group relative inline-flex h-11 w-fit shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-champagne_gold to-[#E8CB6B] px-5 text-[13px] font-bold text-[#241338] shadow-[0_16px_30px_-16px_rgba(212,175,55,0.9)] transition-all hover:-translate-y-0.5"
                  >
                    {promoBanner.cta_text}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                )}
              </div>
            </Reveal>
          )}

          {products.length === 0 ? (
            <Reveal>
              <div
                className={`flex flex-col items-center gap-4 rounded-2xl border border-dashed px-4 py-6 text-center sm:flex-row sm:gap-5 sm:px-7 sm:py-8 sm:text-left ${
                  isPurple
                    ? 'border-white/20 bg-white/[0.07]'
                    : 'border-royal_purple/20 bg-white/80'
                }`}
              >
                <div
                  className={`relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl shadow-[0_18px_30px_-18px_rgba(91,46,145,0.65)] [transform:rotate(-5deg)] sm:h-20 sm:w-20 ${
                    isPurple
                      ? 'border border-white/15 bg-white/10 text-champagne_gold'
                      : 'bg-gradient-to-br from-[#F0E6FF] to-white text-royal_purple ring-1 ring-royal_purple/10'
                  }`}
                  aria-hidden="true"
                >
                  <Package className="h-7 w-7 sm:h-8 sm:w-8" />
                  <span className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-champagne_gold text-[#241338] shadow">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p
                    className={`font-display text-[15px] font-bold ${
                      isPurple ? 'text-white' : 'text-text-primary'
                    }`}
                  >
                    Products coming soon
                  </p>
                  <p
                    className={`mx-auto mt-1.5 max-w-2xl text-[12.5px] leading-relaxed sm:mx-0 sm:text-[13px] ${
                      isPurple ? 'text-white/70' : 'text-text-secondary'
                    }`}
                  >
                    {emptyText}
                  </p>
                  <Link
                    href={linkHref}
                    className={`mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold hover:underline ${
                      isPurple ? 'text-champagne_gold' : 'text-royal_purple'
                    }`}
                  >
                    {shopLinkLabel || linkLabel}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </Reveal>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4 lg:gap-5">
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
        </div>
      </div>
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
  const [heroPaused, setHeroPaused] = useState(false);
  const reduceMotion = useReducedMotion();

  const topCategories = categories.filter((category) => !category.parent_id);
  const realBestSellers = bestSellers.filter((product) => (product.total_orders || 0) > 0);

  const heroItems = useMemo<HeroItem[]>(() => {
    if (slides.length > 0) {
      return slides.map((slide, idx) => ({
        key: slide.id || `slide-${idx}`,
        eyebrow: slide.eyebrow || content.hero.eyebrow || settings.tagline,
        title: slide.heading,
        highlight: '',
        description: slide.subheading || content.hero.description,
        ctaText: slide.cta_text || content.hero.primaryLabel,
        ctaLink: slide.cta_link || content.hero.primaryHref || '/products',
        secondaryText: slide.secondary_cta_text || content.hero.secondaryLabel,
        secondaryLink: slide.secondary_cta_link || content.hero.secondaryHref || '#categories',
        slide,
      }));
    }
    return [
      {
        key: 'fallback-hero',
        eyebrow: content.hero.eyebrow || settings.tagline,
        title: content.hero.title,
        highlight: content.hero.titleHighlight,
        description: content.hero.description,
        ctaText: content.hero.primaryLabel,
        ctaLink: content.hero.primaryHref || '/products',
        secondaryText: content.hero.secondaryLabel,
        secondaryLink: content.hero.secondaryHref || '#categories',
        slide: null,
      },
    ];
  }, [slides, content.hero, settings.tagline]);

  useEffect(() => {
    if (heroItems.length <= 1 || heroPaused) return;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % heroItems.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [heroItems.length, heroPaused]);

  const safeSlideIndex = Math.min(activeSlide, Math.max(0, heroItems.length - 1));
  const hero = heroItems[safeSlideIndex] || heroItems[0];

  const whatsappHref = settings.whatsapp_number
    ? `https://wa.me/${settings.whatsapp_number.replace(/\D/g, '').replace(/^0/, '234')}`
    : null;
  const payOnDeliveryAvailable =
    settings.pay_on_delivery_enabled !== false && Boolean(settings.whatsapp_number);

  const hasAnyProducts =
    featured.length + newArrivals.length + realBestSellers.length + deals.length > 0;
  const showFeaturedShelf = featured.length > 0 || !hasAnyProducts;
  const showDealsShelf = deals.length > 0 || Boolean(promoBanner);
  const categoryCount = topCategories.length;
  const categoryGridClass =
    categoryCount >= 7
      ? 'lg:grid-cols-7'
      : categoryCount === 6
        ? 'lg:grid-cols-6'
        : 'lg:grid-cols-4';

  const whyIcons = [Tag, ShieldCheck, Package, Truck, MessageCircle, FileText];

  return (
    <div className="overflow-hidden bg-white">
      {/* ============================= HERO ============================= */}
      <section className="relative overflow-hidden bg-[linear-gradient(180deg,#F7F1FD_0%,#FBF7FE_44%,#FFFFFF_100%)]">
        <div
          aria-hidden="true"
          className="dotted-field pointer-events-none absolute inset-0 opacity-70"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 top-20 h-72 w-72 rounded-full bg-royal_purple/10 blur-3xl animate-float-slow"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 top-36 h-80 w-80 rounded-full bg-champagne_gold/15 blur-3xl animate-float-slower"
        />

        <div className="relative mx-auto max-w-container px-3 pt-4 sm:px-6 sm:pt-6 lg:px-10 lg:pt-8">
          <div
            onMouseEnter={() => setHeroPaused(true)}
            onMouseLeave={() => setHeroPaused(false)}
            className="relative overflow-hidden rounded-[1.75rem] border border-white/10 bg-[linear-gradient(125deg,#2C154C_0%,#4A2478_38%,#5B2E91_62%,#351A5A_100%)] shadow-[0_36px_90px_-38px_rgba(62,29,107,0.85)] sm:rounded-[2.25rem]"
          >
            <div aria-hidden="true" className="hero-grid-light pointer-events-none absolute inset-0" />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-24 h-[420px] w-[420px] rounded-full bg-champagne_gold/20 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-32 -left-20 h-[360px] w-[360px] rounded-full bg-[#9A63E0]/30 blur-3xl animate-float-slow"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-[8%] top-[10%] hidden h-20 w-20 rotate-12 rounded-[1.5rem] border border-white/10 bg-white/[0.05] lg:block"
            />

            <div className="relative px-5 pb-5 pt-7 sm:px-8 sm:pb-7 sm:pt-9 lg:px-12 lg:pb-9 lg:pt-11">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`${hero.key}-${safeSlideIndex}`}
                  initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? { opacity: 1 } : { opacity: 0, y: -14 }}
                  transition={{ duration: reduceMotion ? 0 : 0.42, ease: EASE_OUT }}
                  className="grid items-center gap-2 lg:grid-cols-[minmax(0,1.04fr)_minmax(0,0.96fr)] lg:gap-4"
                >
                  <div className="relative z-10 text-center lg:text-left">
                    <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-champagne_gold backdrop-blur sm:text-[11px]">
                      <span className="relative flex h-2 w-2" aria-hidden="true">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-champagne_gold opacity-60" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-champagne_gold" />
                      </span>
                      {hero.eyebrow}
                    </p>

                    <h1 className="mx-auto mt-4 max-w-[16ch] font-display text-[clamp(2.05rem,4.3vw,3.75rem)] font-extrabold leading-[1.06] tracking-[-0.025em] text-white text-balance lg:mx-0 lg:max-w-none">
                      {hero.title}
                      {hero.highlight && (
                        <>
                          {' '}
                          <span className="relative inline-block bg-[linear-gradient(100deg,#F8E8AB_0%,#D4AF37_46%,#FFF3C4_100%)] bg-clip-text text-transparent">
                            {hero.highlight}
                            <span
                              aria-hidden="true"
                              className="absolute -bottom-1 left-0 right-0 h-[5px] origin-left rounded-full bg-gradient-to-r from-champagne_gold via-champagne_gold/60 to-transparent"
                            />
                          </span>
                        </>
                      )}
                    </h1>

                    <p className="mx-auto mt-4 max-w-xl text-[13.5px] leading-relaxed text-white/75 sm:text-[15px] lg:mx-0 lg:mt-5 lg:text-[16.5px]">
                      {hero.description}
                    </p>

                    <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center lg:justify-start">
                      <Link
                        href={hero.ctaLink}
                        className="group inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-champagne_gold to-[#E8CB6B] px-6 text-[14px] font-bold text-[#241338] shadow-[0_18px_34px_-16px_rgba(212,175,55,0.85)] transition-all hover:-translate-y-0.5 hover:shadow-[0_22px_40px_-16px_rgba(212,175,55,0.95)]"
                      >
                        {hero.ctaText}
                        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                      </Link>
                      <Link
                        href={hero.secondaryLink}
                        className="group inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 text-[14px] font-semibold text-white backdrop-blur transition-all hover:-translate-y-0.5 hover:bg-white/15"
                      >
                        {hero.secondaryText}
                        <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </Link>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11.5px] text-white/75 sm:text-[12.5px] lg:justify-start">
                      {content.hero.highlights.map((highlight, idx) => (
                        <motion.span
                          key={`${highlight}-${idx}`}
                          initial={reduceMotion ? { opacity: 1 } : { opacity: 0, x: -8 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.35, delay: reduceMotion ? 0 : 0.3 + idx * 0.08 }}
                          className="inline-flex items-center gap-1.5"
                        >
                          <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-champagne_gold/20 text-champagne_gold">
                            <Check className="h-2.5 w-2.5" strokeWidth={3} />
                          </span>
                          {highlight}
                        </motion.span>
                      ))}
                    </div>
                  </div>

                  <Hero3DScene slide={hero.slide} hero={content.hero} settings={settings} />
                </motion.div>
              </AnimatePresence>

              {/* Slider controls */}
              <div className="relative mt-2 flex items-center justify-between gap-3 border-t border-white/10 pt-4 sm:mt-4">
                <div className="flex items-center gap-2">
                  {heroItems.map((item, idx) => (
                    <button
                      key={`${item.key}-dot-${idx}`}
                      type="button"
                      onClick={() => setActiveSlide(idx)}
                      aria-label={`Show slide ${idx + 1}`}
                      aria-current={idx === safeSlideIndex ? 'true' : undefined}
                      className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                        idx === safeSlideIndex
                          ? 'w-8 bg-champagne_gold'
                          : 'w-2 bg-white/25 hover:bg-white/50'
                      }`}
                    />
                  ))}
                  <span className="ml-2 hidden text-[11px] font-medium tabular-nums text-white/55 sm:inline">
                    {String(safeSlideIndex + 1).padStart(2, '0')} / {String(heroItems.length).padStart(2, '0')}
                  </span>
                </div>

                {heroItems.length > 1 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveSlide(
                          (prev) => (prev - 1 + heroItems.length) % heroItems.length
                        )
                      }
                      aria-label="Previous slide"
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur transition-colors hover:bg-white/20 cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveSlide((prev) => (prev + 1) % heroItems.length)}
                      aria-label="Next slide"
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur transition-colors hover:bg-white/20 cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================= TRUST STRIP ============================= */}
      <section className="relative z-10 mx-auto max-w-container px-3 sm:px-6 lg:px-10">
        <div className="grid grid-cols-2 gap-x-3 gap-y-4 rounded-2xl border border-[#EAE2F4] bg-white p-4 shadow-[0_24px_50px_-30px_rgba(62,29,107,0.35)] sm:grid-cols-3 sm:p-5 lg:grid-cols-5 lg:gap-2 lg:p-5">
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
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#F0E6FF] to-white text-royal_purple shadow-[0_10px_18px_-12px_rgba(91,46,145,0.55)] ring-1 ring-royal_purple/10 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:rotate-[-5deg] group-hover:bg-royal_purple group-hover:text-white">
                <TrustBadgeIcon icon={badge.icon} />
              </span>
              <span className="text-[11.5px] font-semibold leading-snug text-text-primary sm:text-[12.5px]">
                {badge.label}
              </span>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ============================= CATEGORY RAIL ============================= */}
      <section id="categories" className="mx-auto max-w-container px-3 pt-8 sm:px-6 sm:pt-10 lg:px-10 lg:pt-12">
        <div className="relative overflow-hidden rounded-3xl border border-[#EAE2F4] bg-white p-4 shadow-[0_18px_44px_-32px_rgba(62,29,107,0.4)] sm:p-6">
          <div
            aria-hidden="true"
            className="dotted-field pointer-events-none absolute inset-0 opacity-40"
          />
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-royal_purple-soft text-royal_purple">
                <LayoutGrid className="h-[18px] w-[18px]" />
              </span>
              <div className="min-w-0">
                <p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#8A6B17] sm:text-[10px]">
                  {content.categories.eyebrow}
                </p>
                <h2 className="font-display text-[17px] font-extrabold leading-tight tracking-tight text-text-primary sm:text-[21px]">
                  {content.categories.title}
                </h2>
              </div>
            </div>
            <Link
              href="/categories"
              className="group inline-flex w-fit shrink-0 items-center gap-1 self-start rounded-full border border-royal_purple/15 bg-white px-3 py-1.5 text-[11px] font-semibold text-royal_purple transition-all hover:bg-royal_purple hover:text-white sm:self-auto sm:px-4 sm:py-2 sm:text-[12.5px]"
            >
              {content.categories.linkLabel}
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>

          {topCategories.length === 0 ? (
            <p className="relative rounded-2xl border border-dashed border-royal_purple/20 bg-[#FAF8FD] px-4 py-7 text-center text-[13px] text-text-secondary">
              {content.categories.emptyText}
            </p>
          ) : (
            <div className={`relative grid grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-4 sm:gap-3 ${categoryGridClass}`}>
              {topCategories.slice(0, 7).map((category, idx) => {
                const childCount = categories.filter((c) => c.parent_id === category.id).length;
                return (
                  <motion.div
                    key={category.id}
                    initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: '-30px' }}
                    transition={{ duration: 0.4, delay: Math.min(idx, 6) * 0.045, ease: EASE_OUT }}
                  >
                    <Link
                      href={`/products?category=${category.slug}`}
                      className="group flex flex-col items-center gap-2 text-center"
                    >
                      <span className="relative flex h-12 w-12 items-center justify-center rounded-2xl border border-[#EDE5F7] bg-gradient-to-br from-white to-[#F0E6FF] text-royal_purple shadow-[0_10px_18px_-12px_rgba(91,46,145,0.45)] transition-all duration-300 group-hover:-translate-y-1.5 group-hover:rotate-[-5deg] group-hover:border-royal_purple group-hover:bg-royal_purple group-hover:text-white group-hover:shadow-[0_16px_26px_-12px_rgba(91,46,145,0.65)] sm:h-14 sm:w-14 lg:h-16 lg:w-16">
                        <CategoryIcon slug={category.slug} className="h-5 w-5 sm:h-6 sm:w-6 lg:h-7 lg:w-7" />
                      </span>
                      <span className="max-w-[110px] text-[10.5px] font-semibold leading-tight text-text-primary transition-colors group-hover:text-royal_purple sm:text-[12px]">
                        {category.name}
                      </span>
                      {childCount > 0 && (
                        <span className="-mt-1 hidden text-[10px] text-text-secondary sm:block">
                          {childCount} range{childCount === 1 ? '' : 's'}
                        </span>
                      )}
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ============================= SHOP BY NEED ============================= */}
      <section className="mx-auto max-w-container px-3 pt-10 sm:px-6 lg:px-10 lg:pt-14">
        <SectionHeading
          eyebrow={content.solutions.eyebrow}
          title={content.solutions.title}
          linkLabel={content.shopLinkLabel}
          linkHref="/products"
        />
        <p className="-mt-2 mb-5 max-w-2xl text-[13px] leading-relaxed text-text-secondary sm:-mt-3 sm:mb-7 sm:text-[14px]">
          {content.solutions.intro}
        </p>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4 lg:gap-5" style={{ perspective: 1200 }}>
          {content.solutions.items.slice(0, 4).map((item, idx) => {
            const theme = NEED_THEMES[idx % NEED_THEMES.length];
            const Icon = solutionIcon(item);
            return (
              <Reveal key={`${item.title}-${idx}`} delay={Math.min(idx, 3) * 0.06} className="h-full">
                <motion.div
                  whileHover={reduceMotion ? undefined : { y: -6, rotateX: 2, rotateY: idx % 2 === 0 ? -2 : 2 }}
                  transition={{ duration: 0.3, ease: EASE_OUT }}
                  className="h-full [transform-style:preserve-3d]"
                >
                  <Link
                    href={item.href}
                    className={`group relative flex h-full min-h-[215px] flex-col overflow-hidden rounded-2xl border p-4 transition-shadow duration-300 sm:min-h-[255px] sm:p-5 lg:p-6 ${theme.card}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full blur-2xl transition-transform duration-500 group-hover:scale-125 ${theme.orb}`}
                    />
                    <span
                      aria-hidden="true"
                      className={`absolute right-2.5 top-1.5 select-none font-display text-[46px] font-extrabold leading-none opacity-[0.08] sm:right-4 sm:top-2 sm:text-[60px] ${theme.number}`}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span
                      className={`relative mb-3 flex h-10 w-10 items-center justify-center rounded-xl transition-transform duration-300 group-hover:-translate-y-1 group-hover:rotate-[-6deg] sm:h-11 sm:w-11 ${theme.icon}`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className={`relative text-[9px] font-bold uppercase tracking-[0.14em] sm:text-[10px] ${theme.eyebrow}`}>
                      {item.audience}
                    </span>
                    <h3 className={`relative mt-1.5 font-display text-[15px] font-extrabold leading-tight tracking-tight sm:text-[18px] lg:text-[19px] ${theme.title}`}>
                      {item.title}
                    </h3>
                    <p className={`relative mt-2 hidden text-[12px] leading-relaxed line-clamp-3 sm:block sm:text-[12.5px] ${theme.body}`}>
                      {item.description}
                    </p>
                    <span className={`relative mt-auto inline-flex items-center gap-1.5 pt-4 text-[11px] font-semibold leading-snug sm:text-[12px] ${theme.link}`}>
                      {item.linkLabel}
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-1" />
                    </span>
                  </Link>
                </motion.div>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* ============================= PRODUCT SHELVES ============================= */}
      {showFeaturedShelf && (
        <ProductShelf
          id="featured"
          eyebrow={content.featured.eyebrow}
          title={content.featured.title}
          linkLabel={content.featured.linkLabel}
          linkHref="/products"
          products={featured}
          emptyText={content.featured.emptyText}
          settings={settings}
          tone="lavender"
          shopLinkLabel={content.shopLinkLabel}
        />
      )}

      {showDealsShelf && (
        <ProductShelf
          eyebrow={content.deals.eyebrow}
          title={content.deals.title}
          linkLabel={content.deals.linkLabel}
          linkHref="/deals"
          products={deals}
          emptyText={content.deals.emptyText}
          settings={settings}
          tone="purple"
          shopLinkLabel={content.shopLinkLabel}
          promoBanner={promoBanner}
          promoEyebrow={content.promo.eyebrow}
        />
      )}

      {newArrivals.length > 0 && (
        <ProductShelf
          eyebrow={content.newArrivals.eyebrow}
          title={content.newArrivals.title}
          linkLabel={content.newArrivals.linkLabel}
          linkHref="/products?sort=newest"
          products={newArrivals}
          emptyText={content.newArrivals.emptyText}
          settings={settings}
          tone="light"
          shopLinkLabel={content.shopLinkLabel}
        />
      )}

      {realBestSellers.length > 0 && (
        <ProductShelf
          eyebrow={content.bestSellers.eyebrow}
          title={content.bestSellers.title}
          linkLabel={content.bestSellers.linkLabel}
          linkHref="/products?sort=popular"
          products={realBestSellers}
          emptyText={content.bestSellers.emptyText}
          settings={settings}
          tone="lavender"
          shopLinkLabel={content.shopLinkLabel}
        />
      )}

      {/* ============================= WHY SHOP ============================= */}
      <section className="mx-auto max-w-container px-3 py-10 sm:px-6 lg:px-10 lg:py-16">
        <div className="grid gap-5 lg:grid-cols-12 lg:items-center lg:gap-8">
          <Reveal className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-[linear-gradient(135deg,#2A1547_0%,#4A2478_50%,#5B2E91_100%)] p-6 text-white shadow-[0_30px_70px_-36px_rgba(62,29,107,0.8)] sm:p-8 lg:p-9">
              <div aria-hidden="true" className="hero-grid-light pointer-events-none absolute inset-0" />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -top-16 h-52 w-52 rounded-full bg-champagne_gold/25 blur-3xl animate-float-slow"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-20 -left-10 h-48 w-48 rounded-full bg-[#9A63E0]/35 blur-3xl"
              />
              <div className="relative">
                <p className="mb-2 inline-flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.16em] text-champagne_gold sm:text-[11px]">
                  <span className="h-px w-5 bg-champagne_gold" aria-hidden="true" />
                  {content.whyShop.eyebrow}
                </p>
                <h2 className="font-display text-[26px] font-extrabold leading-tight tracking-tight text-white sm:text-[32px] lg:text-[34px]">
                  {content.whyShop.title}
                </h2>
                <p className="mt-3 max-w-md text-[13.5px] leading-relaxed text-white/70 sm:text-[14px]">
                  Clear pricing, honest availability and support you can actually reach — practical
                  tech shopping built around how Nigeria buys.
                </p>

                {/* 3D trust tokens */}
                <div className="relative mt-7 flex items-center gap-3" aria-hidden="true">
                  <div className="flex -space-x-2.5" style={{ perspective: 600 }}>
                    {[ShieldCheck, Truck, MessageCircle].map((Icon, idx) => (
                      <span
                        key={idx}
                        className="hero-float flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-champagne_gold shadow-[0_12px_20px_-10px_rgba(15,5,30,0.7)] backdrop-blur"
                        style={{
                          transform: `rotate(${(idx - 1) * 7}deg) translateZ(${idx * 10}px)`,
                          animationDelay: `${idx * 0.6}s`,
                        }}
                      >
                        <Icon className="h-[18px] w-[18px]" />
                      </span>
                    ))}
                  </div>
                  <p className="text-[11.5px] leading-snug text-white/65">
                    {payOnDeliveryAvailable
                      ? 'Shop online or confirm your order on WhatsApp.'
                      : 'Questions before you buy? Our team is one message away.'}
                  </p>
                </div>

                <div className="relative mt-6 flex flex-wrap gap-2.5">
                  <Link
                    href={content.support.primaryHref || '/contact'}
                    className="group inline-flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-[13px] font-bold text-royal_purple transition-all hover:-translate-y-0.5 hover:bg-champagne_gold hover:text-[#241338]"
                  >
                    {content.support.primaryLabel}
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </Link>
                  {whatsappHref && (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 text-[13px] font-semibold text-white backdrop-blur transition-all hover:-translate-y-0.5 hover:bg-white/20"
                    >
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp us
                    </a>
                  )}
                </div>
              </div>
            </div>
          </Reveal>

          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
            {content.whyShop.items.slice(0, 6).map((item, idx) => {
              const Icon = whyIcons[idx % whyIcons.length];
              return (
                <Reveal key={`${item.title}-${idx}`} delay={Math.min(idx, 5) * 0.05} className="h-full">
                  <motion.div
                    whileHover={reduceMotion ? undefined : { y: -4 }}
                    transition={{ duration: 0.25, ease: EASE_OUT }}
                    className="group relative h-full overflow-hidden rounded-2xl border border-[#EAE2F4] bg-white p-4 shadow-[0_10px_30px_-24px_rgba(62,29,107,0.45)] transition-all duration-300 hover:border-royal_purple/25 hover:shadow-[0_22px_40px_-24px_rgba(62,29,107,0.45)] sm:p-5"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute right-4 top-3 select-none font-display text-[28px] font-extrabold leading-none text-royal_purple/[0.07]"
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#F0E6FF] to-white text-royal_purple ring-1 ring-royal_purple/10 transition-all duration-300 group-hover:bg-royal_purple group-hover:text-white">
                      <Icon className="h-[18px] w-[18px]" />
                    </span>
                    <h3 className="font-display text-[14.5px] font-bold leading-snug text-text-primary sm:text-[15.5px]">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-[12.5px] leading-relaxed text-text-secondary">
                      {item.body}
                    </p>
                  </motion.div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================= TESTIMONIALS (real only) ============================= */}
      {testimonials.length > 0 && (
        <section className="mx-auto max-w-container px-3 pb-10 sm:px-6 lg:px-10 lg:pb-14">
          <div className="relative overflow-hidden rounded-[2rem] border border-[#E6DAF6] bg-[linear-gradient(135deg,#FBF8FF_0%,#F0E6FF_55%,#FBF7FF_100%)] px-4 py-7 sm:px-7 sm:py-9 lg:px-9">
            <div aria-hidden="true" className="dotted-field pointer-events-none absolute inset-0 opacity-60" />
            <div className="relative">
              <SectionHeading eyebrow={content.testimonials.eyebrow} title={content.testimonials.title} />
              <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
                {testimonials.map((t, idx) => (
                  <Reveal key={t.id} delay={Math.min(idx, 5) * 0.06} className="h-full">
                    <motion.figure
                      whileHover={reduceMotion ? undefined : { y: -4 }}
                      className="relative h-full rounded-2xl border border-white bg-white p-5 shadow-[0_16px_36px_-28px_rgba(62,29,107,0.5)]"
                    >
                      <Quote className="absolute right-4 top-4 h-8 w-8 text-royal_purple/10" aria-hidden="true" />
                      <div className="mb-3 flex gap-0.5 text-champagne_gold">
                        {Array.from({ length: Math.max(1, Math.min(5, t.rating)) }).map((_, i) => (
                          <Star key={i} className="h-4 w-4 fill-current" />
                        ))}
                      </div>
                      <blockquote className="text-[13.5px] leading-relaxed text-text-primary">
                        &ldquo;{t.quote}&rdquo;
                      </blockquote>
                      <figcaption className="mt-4 flex items-center gap-2.5 text-[13px]">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-royal_purple to-[#7B4BB8] font-display text-[13px] font-bold text-white">
                          {(t.author_name || '?').trim().charAt(0).toUpperCase()}
                        </span>
                        <span>
                          <span className="block font-semibold leading-tight text-text-primary">
                            {t.author_name}
                          </span>
                          {t.author_role && (
                            <span className="text-[12px] text-text-secondary">{t.author_role}</span>
                          )}
                        </span>
                      </figcaption>
                    </motion.figure>
                  </Reveal>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ============================= SOCIAL ============================= */}
      {socialPosts.length > 0 && (
        <section className="mx-auto max-w-container px-3 pb-10 sm:px-6 lg:px-10 lg:pb-14">
          <SectionHeading eyebrow={content.social.eyebrow} title={content.social.title} />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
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
                className="group relative aspect-square overflow-hidden rounded-2xl border border-[#EAE2F4] bg-[#F0E6FF]"
              >
                <Image
                  src={post.image_url}
                  alt={post.caption || 'Blazing Gadgets Hub social post'}
                  fill
                  sizes="(max-width: 768px) 50vw, 25vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
                {post.caption && (
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1F1B24]/80 to-transparent p-3 opacity-0 transition-opacity group-hover:opacity-100">
                    <p className="text-[12px] text-white line-clamp-2">{post.caption}</p>
                  </div>
                )}
              </motion.a>
            ))}
          </div>
        </section>
      )}

      {/* ============================= NEWSLETTER ============================= */}
      <section className="mx-auto max-w-container px-3 pb-10 sm:px-6 lg:px-10 lg:pb-14">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2rem] border border-[#E6DAF6] bg-[linear-gradient(135deg,#FFFFFF_0%,#F7F1FD_45%,#F0E6FF_100%)] px-5 py-8 shadow-[0_30px_60px_-42px_rgba(62,29,107,0.5)] sm:px-8 sm:py-10 lg:px-12">
            <div
              aria-hidden="true"
              className="dotted-field pointer-events-none absolute inset-0 opacity-60"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-16 -top-20 h-56 w-56 rounded-full bg-royal_purple/10 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 right-1/4 h-56 w-56 rounded-full bg-champagne_gold/20 blur-3xl"
            />

            <div className="relative grid items-center gap-7 lg:grid-cols-[minmax(0,1fr)_220px]">
              <div>
                <p className="mb-2 inline-flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.16em] text-royal_purple sm:text-[11px]">
                  <span className="h-px w-5 bg-champagne_gold" aria-hidden="true" />
                  {content.newsletter.eyebrow}
                </p>
                <h2 className="font-display text-[25px] font-extrabold leading-tight tracking-tight text-text-primary sm:text-[31px] lg:text-[34px]">
                  {content.newsletter.title}
                </h2>
                <p className="mt-2.5 max-w-xl text-[13.5px] leading-relaxed text-text-secondary sm:text-[14.5px]">
                  {content.newsletter.body}
                </p>
                <div className="mt-6">
                  <NewsletterForm
                    placeholder={content.newsletter.placeholder}
                    buttonText={content.newsletter.buttonText}
                    consentLabel={content.newsletter.consentLabel}
                    successText={content.newsletter.successText}
                  />
                </div>
              </div>

              {/* 3D newsletter visual */}
              <div
                className="relative mx-auto hidden h-[210px] w-[230px] lg:block"
                style={{ perspective: 800 }}
                aria-hidden="true"
              >
                <div className="absolute inset-6 rounded-full bg-champagne_gold/25 blur-3xl" />
                <div
                  className="absolute left-1/2 top-1/2 h-[134px] w-[176px]"
                  style={{ transform: 'translate(-50%, -50%) rotate(-6deg) rotateY(-12deg)' }}
                >
                  <div className="hero-float flex h-full w-full flex-col rounded-2xl border border-white bg-gradient-to-br from-royal_purple to-[#3A1B63] p-4 text-white shadow-[0_30px_50px_-20px_rgba(62,29,107,0.7)]">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-champagne_gold">
                        Stay in the loop
                      </span>
                      <Sparkles className="h-3.5 w-3.5 text-champagne_gold" />
                    </div>
                    <div className="mt-4 flex items-center gap-2.5">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-champagne_gold text-[#241338]">
                        <Mail className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="font-display text-[12.5px] font-bold leading-tight">
                          New stock &amp; deal alerts
                        </p>
                        <p className="mt-0.5 text-[10px] text-white/60">Straight to your inbox</p>
                      </div>
                    </div>
                    <div className="mt-4 h-2 w-2/3 rounded-full bg-white/20" />
                    <div className="mt-1.5 h-2 w-1/2 rounded-full bg-white/10" />
                  </div>
                </div>
                <div className="absolute right-0 top-0 h-12 w-12">
                  <div className="hero-float-reverse flex h-full w-full items-center justify-center rounded-2xl bg-champagne_gold text-[#241338] shadow-[0_18px_28px_-14px_rgba(138,107,23,0.7)]">
                    <Bell className="h-5 w-5" />
                  </div>
                </div>
                <div className="absolute bottom-1 left-0 h-11 w-11">
                  <div className="hero-float-delayed flex h-full w-full items-center justify-center rounded-2xl border border-white bg-white text-royal_purple shadow-[0_18px_28px_-14px_rgba(62,29,107,0.45)]">
                    <Mail className="h-5 w-5" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ============================= SUPPORT STRIP ============================= */}
      <section className="mx-auto max-w-container px-3 pb-14 sm:px-6 lg:px-10">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2rem] bg-[linear-gradient(120deg,#1F1B24_0%,#2D1B45_50%,#4A2478_100%)] px-5 py-7 text-white shadow-[0_30px_70px_-40px_rgba(31,27,36,0.8)] sm:px-8 sm:py-9 lg:px-10">
            <div aria-hidden="true" className="hero-grid-light pointer-events-none absolute inset-0" />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-14 -top-20 h-64 w-64 rounded-full bg-royal_purple/50 blur-3xl animate-float-slow"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-champagne_gold/20 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-8 top-1/2 hidden h-28 w-28 -translate-y-1/2 rounded-full border border-champagne_gold/20 xl:block"
            />

            <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div className="max-w-xl">
                <p className="mb-2 inline-flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-[0.16em] text-champagne_gold">
                  <Sparkles className="h-3.5 w-3.5" />
                  Here to help
                </p>
                <h2 className="font-display text-[22px] font-extrabold leading-tight tracking-tight sm:text-[27px]">
                  {content.support.title}
                </h2>
                <p className="mt-2 text-[13px] leading-relaxed text-white/70 sm:text-[13.5px]">
                  {content.support.body}
                </p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row md:shrink-0">
                <Link
                  href={content.support.primaryHref || '/contact'}
                  className="group inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-5 text-[13px] font-bold text-royal_purple transition-all hover:-translate-y-0.5 hover:bg-champagne_gold hover:text-[#241338]"
                >
                  {content.support.primaryLabel}
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
                {whatsappHref && (
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/10 px-5 text-[13px] font-semibold text-white backdrop-blur transition-all hover:-translate-y-0.5 hover:bg-white/20"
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
    </div>
  );
}
