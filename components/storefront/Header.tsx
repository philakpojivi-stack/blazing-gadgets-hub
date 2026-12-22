'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  ChevronRight,
  Heart,
  LayoutGrid,
  Menu,
  MessageCircle,
  Search,
  ShoppingCart,
  Sparkles,
  Tag,
  Truck,
  User,
  X,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { CartDrawer } from '@/components/storefront/CartDrawer';
import { SearchModal } from '@/components/storefront/SearchModal';
import { CategoryIcon } from '@/components/storefront/CategoryIcon';
import type { Category, SiteSettings } from '@/types';
import {
  DEFAULT_NAVIGATION_CONTENT,
  type NavLinkItem,
  type NavigationContent,
} from '@/lib/storefront-content';

interface HeaderProps {
  settings: SiteSettings;
  navLinks?: NavLinkItem[];
  navUi?: NavigationContent['ui'];
  categories?: Category[];
}

function BrandMark({
  settings,
  tone = 'dark',
  alwaysShowName = false,
}: {
  settings: SiteSettings;
  tone?: 'dark' | 'light';
  alwaysShowName?: boolean;
}) {
  return (
    <span className="flex items-center gap-2.5">
      {settings.logo_url ? (
        <span className="relative block h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-white shadow-[0_6px_16px_-8px_rgba(31,27,36,0.35)] ring-1 ring-black/[0.04] sm:h-11 sm:w-11 lg:h-12 lg:w-12">
          <Image
            src={settings.logo_url}
            alt={settings.site_name}
            fill
            sizes="48px"
            className="object-contain p-0.5"
            priority
          />
        </span>
      ) : (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-royal_purple to-[#7B48BF] font-display text-[17px] font-extrabold text-white shadow-[0_8px_18px_-8px_rgba(91,46,145,0.7)] sm:h-11 sm:w-11">
          B
        </span>
      )}
      <span
        className={`${
          alwaysShowName ? 'flex' : 'hidden sm:flex'
        } min-w-0 flex-col leading-none`}
      >
          <span
            className={`font-display text-[16px] font-extrabold tracking-tight lg:text-[18px] ${
              tone === 'light' ? 'text-white' : 'text-text-primary'
            }`}
          >
            Blazing{' '}
            <span className={tone === 'light' ? 'text-champagne_gold' : 'text-royal_purple'}>
              Gadgets
            </span>{' '}
            Hub
          </span>
          <span
            className={`mt-1 text-[9px] font-semibold uppercase tracking-[0.18em] lg:text-[10px] ${
              tone === 'light' ? 'text-white/60' : 'text-[#8A6B17]'
            }`}
          >
            {settings.tagline || 'Smart Tech. Better Life.'}
          </span>
      </span>
    </span>
  );
}

function SearchTrigger({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Search products, brands and categories"
      className="group flex h-11 w-full items-center gap-2 rounded-full border border-royal_purple/15 bg-[#F7F4FB] pl-4 pr-1.5 text-left shadow-[inset_0_1px_2px_rgba(31,27,36,0.04)] transition-all duration-200 hover:border-royal_purple/35 hover:bg-white hover:shadow-[0_10px_24px_-16px_rgba(91,46,145,0.55)] sm:h-12 sm:pl-5 sm:pr-2"
    >
      <Search className="h-[18px] w-[18px] shrink-0 text-royal_purple transition-transform duration-200 group-hover:scale-110" />
      <span className="min-w-0 flex-1 truncate text-[12.5px] text-text-secondary sm:text-[14px]">
        Search products, brands and categories
      </span>
      <span className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-royal_purple to-[#743DB8] px-3.5 text-[12px] font-semibold text-white shadow-[0_8px_18px_-6px_rgba(91,46,145,0.6)] transition-all group-hover:shadow-[0_10px_22px_-6px_rgba(91,46,145,0.75)] sm:h-9 sm:px-5 sm:text-[13px]">
        Search
        <ChevronRight className="hidden h-3.5 w-3.5 sm:block" />
      </span>
    </button>
  );
}

export function Header({
  settings,
  navLinks = [],
  navUi,
  categories = [],
}: HeaderProps) {
  const ui = {
    ...DEFAULT_NAVIGATION_CONTENT.ui,
    ...(navUi || {}),
  };
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);

  const { itemCount, openCart, cartIconRef, cartBadgeControls, showPlusOne } = useCart();
  const { user } = useAuth();

  const topCategories = categories.filter((c) => !c.parent_id);
  const utilityLinks = navLinks.filter(
    (link) => !/^(home|shop|categories)$/i.test(link.label.trim())
  );
  const whatsappHref = settings.whatsapp_number
    ? `https://wa.me/${settings.whatsapp_number.replace(/\D/g, '').replace(/^0/, '234')}`
    : null;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCategoriesOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const closeMobileMenu = () => setMobileMenuOpen(false);

  return (
    <>
      {/* Announcement ticker */}
      {settings.announcement_bar_active && settings.announcement_bar_text && (
        <div
          style={{ backgroundColor: settings.announcement_bar_color || '#5B2E91' }}
          className="relative z-40 overflow-hidden text-white"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(42,18,74,0.75),transparent_34%,transparent_66%,rgba(42,18,74,0.75))]"
          />
          <div className="relative mx-auto flex min-h-[38px] max-w-container items-center justify-between gap-4 px-4 py-1.5 text-[11px] sm:px-6 sm:text-[12px] lg:px-10">
            <p className="hidden shrink-0 items-center gap-1.5 font-semibold text-champagne_gold md:flex">
              <Sparkles className="h-3.5 w-3.5" />
              {settings.tagline || 'Smart Tech. Better Life.'}
            </p>
            <div className="min-w-0 flex-1 text-left md:text-center">
              {settings.announcement_bar_link ? (
                <Link
                  href={settings.announcement_bar_link}
                  className="group inline-flex max-w-full items-center gap-1.5 font-medium text-white/95 transition-colors hover:text-champagne_gold"
                >
                  <span className="truncate">{settings.announcement_bar_text}</span>
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </Link>
              ) : (
                <span className="block truncate">{settings.announcement_bar_text}</span>
              )}
            </div>
            <div className="hidden shrink-0 items-center gap-4 text-[11px] font-medium text-white/80 lg:flex">
              {utilityLinks.map((link) => (
                <Link
                  key={`${link.label}-${link.href}`}
                  href={link.href}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap transition-colors hover:text-white"
                >
                  {/deal/i.test(link.label) && <Tag className="h-3.5 w-3.5 text-champagne_gold" />}
                  {link.label}
                </Link>
              ))}
              <span className="h-3.5 w-px bg-white/25" aria-hidden="true" />
              <Link href="/order-lookup" className="inline-flex items-center gap-1.5 whitespace-nowrap transition-colors hover:text-white">
                <Truck className="h-3.5 w-3.5" />
                Track Order
              </Link>
            </div>
          </div>
        </div>
      )}

      <header
        className={`sticky top-0 z-40 transition-shadow duration-300 ${
          scrolled ? 'shadow-[0_12px_34px_-22px_rgba(31,27,36,0.45)]' : ''
        }`}
      >
        {categoriesOpen && (
          <div
            className="fixed inset-0 z-30 bg-[#1F1B24]/35 backdrop-blur-[2px]"
            onClick={() => setCategoriesOpen(false)}
            aria-hidden="true"
          />
        )}

        <div className="relative z-40 bg-white/95 backdrop-blur-md supports-[backdrop-filter]:bg-white/90">
          <div className="mx-auto max-w-container px-4 sm:px-6 lg:px-10">
            {/* Mobile top row */}
            <div className="flex h-16 items-center justify-between gap-2 lg:hidden">
              <div className="flex min-w-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open menu"
                  className="-ml-1 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-text-primary transition-colors hover:bg-royal_purple-soft"
                >
                  <Menu className="h-5 w-5" />
                </button>
                <Link href="/" className="flex min-w-0 items-center" aria-label={`${settings.site_name} home`}>
                  <BrandMark settings={settings} />
                </Link>
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
                <Link
                  href={user ? '/account' : '/account/login'}
                  aria-label="Account"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-text-primary transition-colors hover:bg-royal_purple-soft"
                >
                  <User className="h-[19px] w-[19px]" />
                </Link>
                <motion.button
                  type="button"
                  onClick={openCart}
                  aria-label="Open shopping cart"
                  className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl text-text-primary transition-colors hover:bg-royal_purple-soft"
                >
                  <ShoppingCart className="h-[19px] w-[19px]" />
                  {itemCount > 0 && (
                    <span className="absolute right-0.5 top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-champagne_gold px-1 text-[10px] font-bold text-[#241338]">
                      {itemCount > 99 ? '99+' : itemCount}
                    </span>
                  )}
                </motion.button>
              </div>
            </div>

            {/* Mobile search */}
            <div className="pb-3 lg:hidden">
              <SearchTrigger onClick={() => setSearchOpen(true)} />
            </div>

            {/* Desktop row */}
            <div className="hidden lg:grid lg:h-[86px] lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:items-center lg:gap-6 xl:gap-9">
              <Link href="/" className="flex shrink-0 items-center" aria-label={`${settings.site_name} home`}>
                <BrandMark settings={settings} />
              </Link>

              <div className="mx-auto w-full max-w-[700px]">
                <SearchTrigger onClick={() => setSearchOpen(true)} />
              </div>

              <div className="flex shrink-0 items-center justify-end gap-1 xl:gap-1.5">
                <Link
                  href="/account/wishlist"
                  aria-label="Wishlist"
                  className="group hidden h-11 items-center gap-2 rounded-xl px-2.5 transition-colors hover:bg-royal_purple-soft xl:flex"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F7F3FB] text-royal_purple transition-colors group-hover:bg-royal_purple group-hover:text-white">
                    <Heart className="h-[18px] w-[18px]" />
                  </span>
                  <span className="text-left leading-tight">
                    <span className="block text-[10px] font-medium text-text-secondary">Saved</span>
                    <span className="block text-[12px] font-semibold text-text-primary">Wishlist</span>
                  </span>
                </Link>

                <Link
                  href={user ? '/account' : '/account/login'}
                  aria-label="Account"
                  className="group flex h-11 items-center gap-2 rounded-xl px-2.5 transition-colors hover:bg-royal_purple-soft"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F7F3FB] text-royal_purple transition-colors group-hover:bg-royal_purple group-hover:text-white">
                    <User className="h-[18px] w-[18px]" />
                  </span>
                  <span className="hidden text-left leading-tight xl:block">
                    <span className="block text-[10px] font-medium text-text-secondary">
                      {user ? 'Welcome back' : 'Welcome'}
                    </span>
                    <span className="block text-[12px] font-semibold text-text-primary">
                      {user ? 'My Account' : 'Sign In'}
                    </span>
                  </span>
                </Link>

                <motion.button
                  ref={cartIconRef}
                  animate={cartBadgeControls}
                  type="button"
                  onClick={openCart}
                  aria-label="Open shopping cart"
                  className="group relative flex h-11 items-center gap-2 rounded-xl px-2.5 transition-colors hover:bg-royal_purple-soft"
                >
                  <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-royal_purple text-white shadow-[0_8px_18px_-8px_rgba(91,46,145,0.8)] transition-colors group-hover:bg-royal_purple-hover">
                    <ShoppingCart className="h-[18px] w-[18px]" />
                    {itemCount > 0 && (
                      <span className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-champagne_gold px-1 text-[10px] font-bold text-[#241338] ring-2 ring-white">
                        {itemCount > 99 ? '99+' : itemCount}
                      </span>
                    )}
                  </span>
                  <span className="hidden text-left leading-tight xl:block">
                    <span className="block text-[10px] font-medium text-text-secondary">Your cart</span>
                    <span className="block text-[12px] font-semibold text-text-primary">
                      {itemCount > 0 ? `${itemCount} item${itemCount === 1 ? '' : 's'}` : 'Cart'}
                    </span>
                  </span>
                  <AnimatePresence>
                    {showPlusOne && (
                      <motion.span
                        initial={{ opacity: 0, scale: 0.5, y: 6 }}
                        animate={{ opacity: 1, scale: 1, y: -14 }}
                        exit={{ opacity: 0, scale: 0.6, y: -22 }}
                        transition={{ duration: 0.3 }}
                        className="pointer-events-none absolute right-1 top-0 text-[11px] font-bold text-royal_purple"
                      >
                        +1
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.button>
              </div>
            </div>

            {/* Category rail */}
            <div className="relative border-t border-border-subtle">
              <div className="no-scrollbar flex items-center gap-1 overflow-x-auto py-2">
                <button
                  type="button"
                  onClick={() => setCategoriesOpen((open) => !open)}
                  aria-expanded={categoriesOpen}
                  aria-haspopup="true"
                  className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold transition-colors sm:gap-2 sm:px-3.5 sm:text-[12.5px] ${
                    categoriesOpen
                      ? 'bg-royal_purple text-white shadow-[0_8px_18px_-8px_rgba(91,46,145,0.8)]'
                      : 'bg-royal_purple-soft text-royal_purple hover:bg-royal_purple hover:text-white'
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" />
                  All Categories
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${
                      categoriesOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {topCategories.map((cat) => (
                  <Link
                    key={cat.id}
                    href={`/products?category=${cat.slug}`}
                    onClick={() => setCategoriesOpen(false)}
                    className="group inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium text-text-secondary transition-colors hover:bg-royal_purple-soft hover:text-royal_purple"
                  >
                    <CategoryIcon
                      slug={cat.slug}
                      className="h-4 w-4 text-royal_purple/70 transition-colors group-hover:text-royal_purple"
                    />
                    {cat.name}
                  </Link>
                ))}

              </div>

              <AnimatePresence>
                {categoriesOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute left-0 right-0 top-full z-50"
                  >
                    <div className="max-h-[68vh] overflow-y-auto rounded-b-3xl border border-t-0 border-border-subtle bg-white p-4 shadow-[0_34px_70px_-24px_rgba(31,27,36,0.38)] sm:p-6">
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-display text-[15px] font-bold text-text-primary">
                            Browse all categories
                          </p>
                          <p className="text-[12px] text-text-secondary">
                            Find the right tech by what you need it for.
                          </p>
                        </div>
                        <Link
                          href="/categories"
                          onClick={() => setCategoriesOpen(false)}
                          className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-royal_purple hover:underline"
                        >
                          View all categories
                          <ChevronRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                      {topCategories.length === 0 ? (
                        <p className="rounded-2xl bg-[#F8F5FC] px-4 py-6 text-center text-[13px] text-text-secondary">
                          Categories will appear here once they are added.
                        </p>
                      ) : (
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {topCategories.map((cat) => {
                            const children = categories.filter((c) => c.parent_id === cat.id);
                            return (
                              <div
                                key={cat.id}
                                className="rounded-2xl border border-border-subtle bg-[#FAF8FD] p-3.5 transition-colors hover:border-royal_purple/20"
                              >
                                <Link
                                  href={`/products?category=${cat.slug}`}
                                  onClick={() => setCategoriesOpen(false)}
                                  className="group flex items-center gap-2.5"
                                >
                                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-royal_purple shadow-sm ring-1 ring-royal_purple/10 transition-colors group-hover:bg-royal_purple group-hover:text-white">
                                    <CategoryIcon slug={cat.slug} className="h-[18px] w-[18px]" />
                                  </span>
                                  <span className="font-display text-[13.5px] font-bold leading-snug text-text-primary group-hover:text-royal_purple">
                                    {cat.name}
                                  </span>
                                </Link>
                                {children.length > 0 && (
                                  <ul className="mt-2.5 space-y-1.5 pl-[46px]">
                                    {children.slice(0, 5).map((child) => (
                                      <li key={child.id}>
                                        <Link
                                          href={`/products?category=${child.slug}`}
                                          onClick={() => setCategoriesOpen(false)}
                                          className="text-[12px] text-text-secondary transition-colors hover:text-royal_purple"
                                        >
                                          {child.name}
                                        </Link>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile menu drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 bg-[#1F1B24]/50 backdrop-blur-sm"
              onClick={closeMobileMenu}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 270 }}
              className="relative flex h-full w-[90%] max-w-[390px] flex-col bg-white shadow-2xl"
            >
              <div className="relative overflow-hidden bg-gradient-to-br from-[#3E1D6B] via-royal_purple to-[#2A1547] px-5 pb-5 pt-5 text-white">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-10 -top-16 h-40 w-40 rounded-full bg-champagne_gold/25 blur-3xl"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-16 left-8 h-32 w-32 rounded-full bg-white/10 blur-2xl"
                />
                <div className="relative flex items-center justify-between gap-3">
                  <BrandMark settings={settings} tone="light" alwaysShowName />
                  <button
                    type="button"
                    onClick={closeMobileMenu}
                    aria-label="Close menu"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <p className="relative mt-5 max-w-[250px] text-[12.5px] leading-relaxed text-white/75">
                  Practical technology, clear Naira pricing and delivery across Nigeria.
                </p>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-5">
                <nav aria-label="Mobile navigation" className="space-y-1">
                  {navLinks.map((link) => (
                    <Link
                      key={`${link.label}-${link.href}`}
                      href={link.href}
                      onClick={closeMobileMenu}
                      className="flex items-center justify-between rounded-xl px-3 py-3 font-display text-[15px] font-bold text-text-primary transition-colors hover:bg-royal_purple-soft hover:text-royal_purple"
                    >
                      {link.label}
                      <ChevronRight className="h-4 w-4 text-text-secondary" />
                    </Link>
                  ))}
                </nav>

                {topCategories.length > 0 && (
                  <div className="mt-6">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-text-secondary">
                        {ui.shopByCategory}
                      </p>
                      <Link
                        href="/categories"
                        onClick={closeMobileMenu}
                        className="text-[12px] font-semibold text-royal_purple"
                      >
                        View all
                      </Link>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {topCategories.map((cat) => (
                        <Link
                          key={cat.id}
                          href={`/products?category=${cat.slug}`}
                          onClick={closeMobileMenu}
                          className="group flex min-h-[62px] items-center gap-2.5 rounded-2xl border border-border-subtle bg-[#FAF8FD] p-2.5 transition-all hover:border-royal_purple/25 hover:bg-royal_purple-soft"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-royal_purple shadow-sm ring-1 ring-royal_purple/10 transition-colors group-hover:bg-royal_purple group-hover:text-white">
                            <CategoryIcon slug={cat.slug} className="h-[18px] w-[18px]" />
                          </span>
                          <span className="text-[12px] font-semibold leading-snug text-text-primary">
                            {cat.name}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-6 rounded-2xl border border-border-subtle bg-[#FAF8FD] p-4">
                  <p className="font-display text-[13px] font-bold text-text-primary">
                    Need a hand choosing?
                  </p>
                  <p className="mt-1 text-[12px] leading-relaxed text-text-secondary">
                    Confirm availability, compatibility or delivery before you order.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {whatsappHref && (
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={closeMobileMenu}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1FA855] px-3.5 text-[12px] font-semibold text-white"
                      >
                        <MessageCircle className="h-4 w-4" />
                        WhatsApp
                      </a>
                    )}
                    <Link
                      href="/contact"
                      onClick={closeMobileMenu}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-royal_purple/20 bg-white px-3.5 text-[12px] font-semibold text-royal_purple"
                    >
                      Contact us
                    </Link>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 border-t border-border-subtle px-5 py-4">
                <Link
                  href={user ? '/account' : '/account/login'}
                  onClick={closeMobileMenu}
                  className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-royal_purple text-[13px] font-semibold text-white"
                >
                  {user ? ui.myAccount : ui.signIn}
                </Link>
                <Link
                  href="/account/wishlist"
                  onClick={closeMobileMenu}
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-border-subtle px-4 text-[13px] font-semibold text-text-primary"
                >
                  <Heart className="h-4 w-4 text-royal_purple" />
                  {ui.wishlist}
                </Link>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <CartDrawer currencySymbol={settings.currency_symbol} currencyCode={settings.currency_code} />
      <SearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        currencySymbol={settings.currency_symbol}
        currencyCode={settings.currency_code}
        categories={categories}
      />
    </>
  );
}
