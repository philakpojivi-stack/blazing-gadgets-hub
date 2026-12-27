'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  ChevronDown,
  ChevronRight,
  Heart,
  Home,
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
import { NoticeMarquee } from '@/components/storefront/NoticeMarquee';
import { getCategoryDescendantIds, getChildCategories, getStorefrontCategoryGroups } from '@/lib/categories';
import type { Category, SiteSettings } from '@/types';
import {
  DEFAULT_DELIVERY_NOTICES,
  DEFAULT_NAVIGATION_CONTENT,
  type NavLinkItem,
  type NavigationContent,
} from '@/lib/storefront-content';

interface HeaderProps {
  settings: SiteSettings;
  navLinks?: NavLinkItem[];
  primaryLinks?: NavLinkItem[];
  navUi?: Partial<NavigationContent['ui']>;
  categories?: Category[];
}

/** Legacy purple values stored in older settings rows map to the new ink bar. */
function announcementColor(raw?: string | null) {
  return (raw || '').trim() || '#5B2E91';
}

function BrandName({ name, highlightClass }: { name: string; highlightClass: string }) {
  const match = /gadgets/i.exec(name);
  if (!match || match.index === undefined) return <>{name}</>;
  return (
    <>
      {name.slice(0, match.index)}
      <span className={highlightClass}>
        {name.slice(match.index, match.index + match[0].length)}
      </span>
      {name.slice(match.index + match[0].length)}
    </>
  );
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
  const siteName = settings.site_name || 'Blazing Gadgets Hub';
  return (
    <span data-bg-ignore="true" className="flex items-center gap-2.5">
      {settings.logo_url ? (
        <span className="relative block h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-white ring-1 ring-ink-100 sm:h-11 sm:w-11">
          <Image
            src={settings.logo_url}
            alt={siteName}
            fill
            sizes="44px"
            className="object-contain p-0.5"
            priority
          />
        </span>
      ) : (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-600 font-display text-[20px] font-bold text-white shadow-sm">
          {siteName.trim().charAt(0).toUpperCase() || 'B'}
        </span>
      )}
      <span className={`${alwaysShowName ? 'flex' : 'hidden sm:flex'} min-w-0 flex-col leading-none`}>
        <span
          className={`font-display text-[17px] font-bold tracking-tight lg:text-[19px] ${
            tone === 'light' ? 'text-white' : 'text-ink-900'
          }`}
        >
          <BrandName
            name={siteName}
            highlightClass={tone === 'light' ? 'text-brand-300' : 'text-brand-600'}
          />
        </span>
        <span
          className={`mt-1 text-[9px] font-semibold uppercase tracking-[0.16em] lg:text-[9.5px] ${
            tone === 'light' ? 'text-white/60' : 'text-ink-400'
          }`}
        >
          {settings.tagline || 'Smart Tech. Better Life.'}
        </span>
      </span>
    </span>
  );
}

function SearchTrigger({
  onClick,
  placeholder,
  buttonLabel,
}: {
  onClick: () => void;
  placeholder: string;
  buttonLabel: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={placeholder}
      className="group flex h-11 w-full items-center gap-2 rounded-lg border border-ink-200 bg-[#F7F4FB] pl-3.5 pr-1.5 text-left transition-all duration-200 hover:border-ink-300 hover:bg-white focus:bg-white sm:h-12 sm:pl-4"
    >
      <Search className="h-[18px] w-[18px] shrink-0 text-ink-400 transition-colors group-hover:text-brand-600" />
      <span
        data-bg-field="ui.searchPlaceholder"
        className="min-w-0 flex-1 truncate text-[12.5px] text-ink-500 sm:text-[13.5px]"
      >
        {placeholder}
      </span>
      <span
        data-bg-field="ui.searchButton"
        className="btn-glow ripple-effect inline-flex h-8 shrink-0 items-center gap-1 rounded-md bg-brand-600 px-3.5 text-[12px] font-semibold text-white transition-colors hover:bg-brand-700 sm:h-9 sm:px-5 sm:text-[13px]"
      >
        {buttonLabel}
        <ChevronRight className="hidden h-3.5 w-3.5 sm:block" />
      </span>
    </button>
  );
}

function CategoryParamSync({ onChange }: { onChange: (slug: string | null) => void }) {
  const searchParams = useSearchParams();
  const category = searchParams.get('category');
  useEffect(() => {
    onChange(category);
  }, [category, onChange]);
  return null;
}

export function Header({
  settings,
  navLinks = [],
  primaryLinks = DEFAULT_NAVIGATION_CONTENT.primaryLinks,
  navUi,
  categories = [],
}: HeaderProps) {
  const ui = {
    ...DEFAULT_NAVIGATION_CONTENT.ui,
    ...(navUi || {}),
  };
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [openCategoryId, setOpenCategoryId] = useState<string | null>(null);
  const [mobileOpenCategoryId, setMobileOpenCategoryId] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const headerRef = useRef<HTMLElement>(null);
  const hoverOpenTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoverCloseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearHoverTimers = () => {
    if (hoverOpenTimer.current) {
      clearTimeout(hoverOpenTimer.current);
      hoverOpenTimer.current = null;
    }
    if (hoverCloseTimer.current) {
      clearTimeout(hoverCloseTimer.current);
      hoverCloseTimer.current = null;
    }
  };

  // Desktop mouse hover opens the subcategory dropdown with a small intent
  // delay; touch/pen taps keep using the click toggle instead.
  const openCategoryOnHover = (id: string, pointerType: string) => {
    if (pointerType !== 'mouse') return;
    clearHoverTimers();
    hoverOpenTimer.current = setTimeout(() => {
      hoverOpenTimer.current = null;
      setCategoriesOpen(false);
      setOpenCategoryId(id);
    }, 60);
  };

  const scheduleCategoryClose = (pointerType: string) => {
    if (pointerType !== 'mouse') return;
    if (hoverOpenTimer.current) {
      clearTimeout(hoverOpenTimer.current);
      hoverOpenTimer.current = null;
    }
    if (hoverCloseTimer.current) clearTimeout(hoverCloseTimer.current);
    // Delay lets the pointer travel from the rail button into the panel.
    hoverCloseTimer.current = setTimeout(() => {
      hoverCloseTimer.current = null;
      setOpenCategoryId(null);
    }, 180);
  };

  const keepCategoryOpen = () => {
    if (hoverCloseTimer.current) {
      clearTimeout(hoverCloseTimer.current);
      hoverCloseTimer.current = null;
    }
  };

  const { itemCount, openCart, cartIconRef, cartBadgeControls, showPlusOne } = useCart();
  const { user } = useAuth();

  const shopCategories = getStorefrontCategoryGroups(categories);
  const openCategory = shopCategories.find((cat) => cat.id === openCategoryId) ?? null;
  const openCategoryChildren = openCategory
    ? getChildCategories(categories, openCategory.id)
    : [];
  // Autosaved drafts can briefly keep a link whose label or href was cleared
  // mid-typing; never render empty/broken links on the storefront.
  const visibleLinks = navLinks
    .map((link, idx) => ({ ...link, idx }))
    .filter((link) => link.label.trim() && link.href.trim());
  const utilityLinks = visibleLinks.filter(
    (link) => !/^(home|shop|categories)$/i.test(link.label.trim())
  );
  const whatsappHref = settings.whatsapp_number
    ? `https://wa.me/${settings.whatsapp_number.replace(/\D/g, '').replace(/^0/, '234')}`
    : null;

  const isCategorySelected = (cat: Category) => {
    if (!pathname.startsWith('/products') || !activeCategory) return false;
    const active = categories.find((item) => item.slug === activeCategory);
    return active
      ? getCategoryDescendantIds(categories, cat.id).includes(active.id)
      : activeCategory === cat.slug;
  };
  const visiblePrimaryLinks = primaryLinks
    .map((link, idx) => ({ ...link, idx }))
    .filter((link) => link.label.trim() && link.href.trim());
  const homeLink =
    visiblePrimaryLinks.find((link) => link.href.trim() === '/') ??
    visiblePrimaryLinks[0] ??
    null;
  const announcementLink = settings.announcement_bar_link;
  const announcementText = settings.announcement_bar_text;
  const noticeItems = [announcementText, ...DEFAULT_DELIVERY_NOTICES].filter(Boolean);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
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
        setOpenCategoryId(null);
        setMobileMenuOpen(false);
        setMobileOpenCategoryId(null);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Close the desktop subcategory dropdown when clicking outside the header.
  useEffect(() => {
    if (!openCategoryId) return;
    const onPointerDown = (event: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setOpenCategoryId(null);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [openCategoryId]);

  useEffect(() => clearHoverTimers, []);

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
    setMobileOpenCategoryId(null);
  };

  return (
    <>
      {/* ============ Announcement marquee bar ============ */}
      {settings.announcement_bar_active && announcementText && (
        <div
          style={{ backgroundColor: announcementColor(settings.announcement_bar_color) }}
          className="marquee-paused relative z-40 overflow-hidden text-white"
        >
          {/* Mobile: continuous scrolling notices (CG checkout-marquee pattern) */}
          <div className="flex min-h-[36px] items-center gap-1.5 pl-2.5 md:hidden">
            <NoticeMarquee
              items={noticeItems}
              className="min-w-0 flex-1"
              itemClassName="text-[11px] font-medium text-white/90"
            />
            <Link
              href="/"
              aria-label="Home"
              data-bg-field={homeLink ? `primaryLinks.${homeLink.idx}.label` : undefined}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md bg-white/10 px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-white/20"
            >
              <Home className="h-3.5 w-3.5" />
              {homeLink?.label || 'Home'}
            </Link>
          </div>

          {/* Desktop: tagline · message · quick links */}
          <div className="relative mx-auto hidden min-h-[38px] max-w-container items-center justify-between gap-4 px-6 py-1.5 text-[11.5px] md:flex lg:px-10">
            <p
              data-bg-ignore="true"
              className="flex shrink-0 items-center gap-1.5 font-semibold text-white/90"
            >
              <Sparkles className="h-3.5 w-3.5 text-brand-400" />
              {settings.tagline || 'Smart Tech. Better Life.'}
            </p>
            <NoticeMarquee
              items={noticeItems}
              className="min-w-0 flex-1"
              itemClassName="text-[11.5px] font-medium text-white/85"
            />
            <Link
              href="/"
              aria-label="Home"
              data-bg-field={homeLink ? `primaryLinks.${homeLink.idx}.label` : undefined}
              className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md bg-white/10 px-2.5 text-[11px] font-semibold text-white transition-colors hover:bg-white/20 lg:hidden"
            >
              <Home className="h-3.5 w-3.5" />
              {homeLink?.label || 'Home'}
            </Link>
            <div className="hidden shrink-0 items-center gap-4 text-[11px] font-medium text-white/70 lg:flex">
              <Link
                href="/"
                data-bg-field={homeLink ? `primaryLinks.${homeLink.idx}.label` : undefined}
                className="inline-flex items-center gap-1.5 whitespace-nowrap transition-colors hover:text-white"
              >
                <Home className="h-3.5 w-3.5 text-brand-400" />
                {homeLink?.label || 'Home'}
              </Link>
              {utilityLinks.map((link) => (
                <Link
                  key={`${link.label}-${link.href}`}
                  href={link.href}
                  data-bg-field={`links.${link.idx}.label`}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap transition-colors hover:text-white"
                >
                  {/deal/i.test(link.label) && <Tag className="h-3.5 w-3.5 text-brand-400" />}
                  {link.label}
                </Link>
              ))}
              <span className="h-3.5 w-px bg-white/20" aria-hidden="true" />
              <Link
                href="/order-lookup"
                className="inline-flex items-center gap-1.5 whitespace-nowrap transition-colors hover:text-white"
              >
                <Truck className="h-3.5 w-3.5" />
                <span data-bg-field="ui.trackOrder">{ui.trackOrder}</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      <Suspense fallback={null}>
        <CategoryParamSync onChange={setActiveCategory} />
      </Suspense>

      {/* ============ Header ============ */}
      <header
        ref={headerRef}
        className={`sticky top-0 z-40 border-b border-ink-100 bg-white/95 backdrop-blur-md transition-shadow duration-300 supports-[backdrop-filter]:bg-white/90 ${
          scrolled ? 'shadow-header' : ''
        }`}
      >
        {(categoriesOpen || openCategoryId) && (
          <div
            className="fixed inset-0 z-30 bg-ink-900/35 backdrop-blur-[2px]"
            onClick={() => {
              setCategoriesOpen(false);
              setOpenCategoryId(null);
            }}
            aria-hidden="true"
          />
        )}

        <div className="relative z-40">
          <div className="mx-auto max-w-container px-4 sm:px-6 lg:px-10">
            {/* ---- Mobile top row ---- */}
            <div className="flex h-16 items-center justify-between gap-2 lg:hidden">
              <div className="flex min-w-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open menu"
                  className="-ml-1.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-ink-900 transition-colors hover:bg-ink-50"
                >
                  <Menu className="h-5 w-5" />
                </button>
                <Link href="/" className="flex min-w-0 items-center" aria-label={`${settings.site_name} home`}>
                  <BrandMark settings={settings} />
                </Link>
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
                <Link
                  href="/account"
                  aria-label={user ? 'Account' : 'Account — Sign In or Create Account'}
                  className="inline-flex h-14 min-w-[50px] flex-col items-center justify-center gap-1 rounded-lg px-1.5 text-ink-700 transition-colors hover:bg-ink-50 hover:text-brand-700"
                >
                  <User className="h-[19px] w-[19px]" />
                  <span data-bg-field="ui.accountCaption" className="text-[11px] font-semibold leading-none">
                    {ui.accountCaption}
                  </span>
                </Link>
                <Link
                  href="/account/wishlist"
                  aria-label="Wishlist"
                  className="inline-flex h-14 min-w-[50px] flex-col items-center justify-center gap-1 rounded-lg px-1.5 text-ink-700 transition-colors hover:bg-ink-50 hover:text-brand-700"
                >
                  <Heart className="h-[19px] w-[19px]" />
                  <span data-bg-field="ui.wishlist" className="text-[11px] font-semibold leading-none">
                    {ui.wishlist}
                  </span>
                </Link>
                <motion.button
                  type="button"
                  onClick={openCart}
                  aria-label={
                    itemCount > 0
                      ? `Open shopping cart, ${itemCount} item${itemCount === 1 ? '' : 's'}`
                      : 'Open shopping cart'
                  }
                  className="relative inline-flex h-14 min-w-[46px] flex-col items-center justify-center gap-1 rounded-lg px-1.5 text-ink-700 transition-colors hover:bg-ink-50 hover:text-brand-700"
                >
                  <span className="relative">
                    <ShoppingCart className="h-[19px] w-[19px]" />
                    {itemCount > 0 && (
                      <span className="absolute -right-2 -top-1.5 flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-brand-600 px-1 text-[9px] font-bold leading-none text-white">
                        {itemCount > 99 ? '99+' : itemCount}
                      </span>
                    )}
                  </span>
                  <span data-bg-field="ui.cartLabel" className="text-[11px] font-semibold leading-none">
                    {ui.cartLabel}
                  </span>
                </motion.button>
              </div>
            </div>

            {/* ---- Mobile search ---- */}
            <div className="pb-3 lg:hidden">
              <SearchTrigger
                onClick={() => setSearchOpen(true)}
                placeholder={ui.searchPlaceholder}
                buttonLabel={ui.searchButton}
              />
            </div>

            {/* ---- Desktop row: brand · primary nav · search · actions ---- */}
            <div className="hidden lg:flex lg:h-[76px] lg:items-center lg:gap-6 xl:gap-8">
              <Link href="/" className="flex shrink-0 items-center" aria-label={`${settings.site_name} home`}>
                <BrandMark settings={settings} />
              </Link>

              <nav aria-label="Primary" className="hidden shrink-0 items-center gap-5 xl:flex 2xl:gap-7">
                {visiblePrimaryLinks.map((link) => {
                  const active =
                    link.href === '/'
                      ? pathname === '/'
                      : pathname === link.href || pathname.startsWith(`${link.href}/`);
                  return (
                    <Link
                      key={`${link.href}-${link.idx}`}
                      href={link.href}
                      data-bg-field={`primaryLinks.${link.idx}.label`}
                      aria-current={active ? 'page' : undefined}
                      className={`relative whitespace-nowrap text-[13.5px] font-medium transition-colors ${
                        active ? 'text-brand-700' : 'text-ink-700 hover:text-brand-700'
                      }`}
                    >
                      {link.label}
                      <span
                        aria-hidden="true"
                        className={`absolute -bottom-[9px] left-0 right-0 h-[2px] rounded-full bg-brand-600 transition-all duration-200 ${
                          active ? 'opacity-100' : 'opacity-0'
                        }`}
                      />
                    </Link>
                  );
                })}
              </nav>

              <div className="min-w-0 max-w-[600px] flex-1">
                <SearchTrigger
                  onClick={() => setSearchOpen(true)}
                  placeholder={ui.searchPlaceholder}
                  buttonLabel={ui.searchButton}
                />
              </div>

              <div className="ml-auto flex shrink-0 items-center gap-0.5 xl:gap-1">
                <Link
                  href="/account/wishlist"
                  aria-label="Wishlist"
                  className="group flex h-11 items-center gap-2 rounded-lg px-2.5 transition-colors hover:bg-ink-50"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink-50 text-ink-700 transition-colors group-hover:bg-brand-600 group-hover:text-white">
                    <Heart className="h-[18px] w-[18px]" />
                  </span>
                  <span className="text-left leading-tight">
                    <span
                      data-bg-field="ui.savedLabel"
                      className="block text-[10px] font-medium text-ink-500"
                    >
                      {ui.savedLabel}
                    </span>
                    <span
                      data-bg-field="ui.wishlist"
                      className="block text-[12px] font-semibold text-ink-900"
                    >
                      {ui.wishlist}
                    </span>
                  </span>
                </Link>

                <Link
                  href="/account"
                  aria-label={user ? 'Account — My Account' : 'Account — Sign In'}
                  className="group flex h-11 items-center gap-2 rounded-lg px-2.5 transition-colors hover:bg-ink-50"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink-50 text-ink-700 transition-colors group-hover:bg-brand-600 group-hover:text-white">
                    <User className="h-[18px] w-[18px]" />
                  </span>
                  <span className="text-left leading-tight">
                    <span
                      data-bg-field="ui.accountCaption"
                      className="block text-[10px] font-medium text-ink-500"
                    >
                      {ui.accountCaption}
                    </span>
                    <span
                      data-bg-field={user ? 'ui.myAccount' : 'ui.signIn'}
                      className="block text-[12px] font-semibold text-ink-900"
                    >
                      {user ? ui.myAccount : ui.signIn}
                    </span>
                  </span>
                </Link>

                <motion.button
                  ref={cartIconRef}
                  animate={cartBadgeControls}
                  type="button"
                  onClick={openCart}
                  aria-label={
                    itemCount > 0
                      ? `Open shopping cart, ${itemCount} item${itemCount === 1 ? '' : 's'}`
                      : 'Open shopping cart'
                  }
                  className="group relative flex h-11 items-center gap-2 rounded-lg px-2.5 transition-colors hover:bg-ink-50"
                >
                  <span className="relative flex h-9 w-9 items-center justify-center rounded-lg bg-ink-900 text-white transition-colors group-hover:bg-brand-600">
                    <ShoppingCart className="h-[18px] w-[18px]" />
                    {itemCount > 0 && (
                      <span className="absolute -right-1.5 -top-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
                        {itemCount > 99 ? '99+' : itemCount}
                      </span>
                    )}
                  </span>
                  <span className="text-left leading-tight">
                    <span
                      data-bg-field="ui.cartCaption"
                      className="block text-[10px] font-medium text-ink-500"
                    >
                      {ui.cartCaption}
                    </span>
                    <span
                      data-bg-field="ui.cartLabel"
                      className="block text-[12px] font-semibold text-ink-900"
                    >
                      {itemCount > 0
                        ? `${ui.cartLabel} (${itemCount > 99 ? '99+' : itemCount})`
                        : ui.cartLabel}
                    </span>
                  </span>
                  <AnimatePresence>
                    {showPlusOne && (
                      <motion.span
                        initial={{ opacity: 0, scale: 0.5, y: 6 }}
                        animate={{ opacity: 1, scale: 1, y: -14 }}
                        exit={{ opacity: 0, scale: 0.6, y: -22 }}
                        transition={{ duration: 0.3 }}
                        className="pointer-events-none absolute right-1 top-0 text-[11px] font-bold text-brand-600"
                      >
                        +1
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.button>
              </div>
            </div>

            {/* ---- Category navigation rail ---- */}
            <nav aria-label="Categories" className="relative border-t border-ink-100">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-white to-transparent"
              />
              <div className="no-scrollbar flex items-center gap-0.5 overflow-x-auto py-2 pr-6 xl:gap-0.5">
                <button
                  type="button"
                  onClick={() => {
                    clearHoverTimers();
                    setOpenCategoryId(null);
                    setCategoriesOpen((open) => !open);
                  }}
                  onPointerEnter={(event) => {
                    if (event.pointerType !== 'mouse') return;
                    clearHoverTimers();
                    setOpenCategoryId(null);
                  }}
                  aria-expanded={categoriesOpen}
                  aria-haspopup="true"
                  className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[12.5px] font-semibold transition-colors sm:gap-2 sm:px-3.5 ${
                    categoriesOpen
                      ? 'bg-ink-900 text-white'
                      : 'bg-ink-900 text-white hover:bg-brand-600'
                  }`}
                >
                  <LayoutGrid className="h-4 w-4" />
                  <span data-bg-field="ui.allCategories">{ui.allCategories}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform duration-200 ${
                      categoriesOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {shopCategories.map((cat) => {
                  const selected = isCategorySelected(cat);
                  const children = getChildCategories(categories, cat.id);
                  const hasChildren = children.length > 0;
                  const isOpen = openCategoryId === cat.id;
                  const itemClass = `group relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[12px] transition-colors ${
                    selected || isOpen
                      ? 'bg-brand-600 font-semibold text-white shadow-sm ring-1 ring-brand-600'
                      : 'font-medium text-ink-700 hover:bg-brand-50 hover:text-brand-700'
                  }`;
                  const content = (
                    <>
                      <CategoryIcon
                        slug={cat.slug}
                        className={`h-4 w-4 transition-colors ${
                          selected || isOpen
                            ? 'text-white'
                            : 'text-ink-400 group-hover:text-brand-600'
                        }`}
                      />
                      <span data-bg-ignore="true">{cat.name}</span>
                      {hasChildren && (
                        <ChevronDown
                          className={`h-3 w-3 transition-transform duration-200 ${
                            isOpen ? 'rotate-180' : ''
                          }`}
                        />
                      )}
                    </>
                  );

                  if (!hasChildren) {
                    return (
                      <Link
                        key={cat.id}
                        href={`/products?category=${cat.slug}`}
                        onClick={() => {
                          clearHoverTimers();
                          setCategoriesOpen(false);
                          setOpenCategoryId(null);
                        }}
                        onPointerEnter={(event) => {
                          if (event.pointerType !== 'mouse') return;
                          clearHoverTimers();
                          setOpenCategoryId(null);
                        }}
                        aria-current={selected ? 'page' : undefined}
                        className={itemClass}
                      >
                        {content}
                      </Link>
                    );
                  }

                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        clearHoverTimers();
                        setCategoriesOpen(false);
                        setOpenCategoryId((current) => (current === cat.id ? null : cat.id));
                      }}
                      onPointerEnter={(event) => openCategoryOnHover(cat.id, event.pointerType)}
                      onPointerLeave={(event) => scheduleCategoryClose(event.pointerType)}
                      aria-expanded={isOpen}
                      aria-haspopup="true"
                      aria-controls="category-submenu"
                      className={itemClass}
                    >
                      {content}
                    </button>
                  );
                })}

              </div>

              <AnimatePresence>
                {categoriesOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute -left-4 -right-4 top-full z-50 sm:-left-6 sm:-right-6 lg:-left-10 lg:-right-10"
                  >
                    <div className="mx-4 max-h-[68vh] overflow-y-auto rounded-b-2xl border border-t-0 border-ink-100 bg-white p-5 shadow-[0_24px_50px_-24px_rgba(31,27,36,0.35)] sm:mx-6 sm:p-6 lg:mx-10">
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p
                            data-bg-field="ui.browseCategoriesTitle"
                            className="font-display text-[15px] font-bold text-ink-900"
                          >
                            {ui.browseCategoriesTitle}
                          </p>
                          <p
                            data-bg-field="ui.browseCategoriesSubtitle"
                            className="text-[12px] text-ink-500"
                          >
                            {ui.browseCategoriesSubtitle}
                          </p>
                        </div>
                        <Link
                          href="/categories"
                          onClick={() => setCategoriesOpen(false)}
                          data-bg-field="ui.viewAllCategories"
                          className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-brand-600 hover:underline"
                        >
                          {ui.viewAllCategories}
                          <ChevronRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                      {shopCategories.length === 0 ? (
                        <p
                          data-bg-field="ui.categoriesEmptyText"
                          className="rounded-xl bg-ink-50 px-4 py-6 text-center text-[13px] text-ink-500"
                        >
                          {ui.categoriesEmptyText}
                        </p>
                      ) : (
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {shopCategories.map((cat) => {
                            const children = getChildCategories(categories, cat.id);
                            const selected = isCategorySelected(cat);
                            return (
                              <div
                                key={cat.id}
                                className={`rounded-xl border p-3.5 transition-colors ${
                                  selected
                                    ? 'border-brand-600 bg-brand-50/70 ring-1 ring-brand-600'
                                    : 'border-ink-100 bg-ink-50/60 hover:border-brand-200 hover:bg-brand-50/40'
                                }`}
                              >
                                <Link
                                  href={`/products?category=${cat.slug}`}
                                  onClick={() => setCategoriesOpen(false)}
                                  className="group flex items-center gap-2.5"
                                >
                                  <span
                                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg shadow-sm ring-1 transition-colors ${
                                      selected
                                        ? 'bg-brand-600 text-white ring-brand-600'
                                        : 'bg-white text-brand-600 ring-ink-100 group-hover:bg-brand-600 group-hover:text-white'
                                    }`}
                                  >
                                    <CategoryIcon slug={cat.slug} className="h-[18px] w-[18px]" />
                                  </span>
                                  <span
                                    className={`font-display text-[13.5px] font-bold leading-snug ${
                                      selected
                                        ? 'text-brand-700'
                                        : 'text-ink-900 group-hover:text-brand-700'
                                    }`}
                                  >
                                    {cat.name}
                                  </span>
                                </Link>
                                {children.length > 0 && (
                                  <ul className="mt-2.5 space-y-1.5 pl-[46px]">
                                    {children.slice(0, 6).map((child) => {
                                      const childSelected = activeCategory === child.slug;
                                      return (
                                        <li key={child.id}>
                                          <Link
                                            href={`/products?category=${child.slug}`}
                                            onClick={() => setCategoriesOpen(false)}
                                            className={`text-[12px] transition-colors ${
                                              childSelected
                                                ? 'font-semibold text-brand-700 underline'
                                                : 'text-ink-500 hover:text-brand-600'
                                            }`}
                                          >
                                            {child.name}
                                          </Link>
                                        </li>
                                      );
                                    })}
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

              {/* ---- Subcategory dropdown for the clicked category ---- */}
              <AnimatePresence>
                {openCategory && openCategoryChildren.length > 0 && (
                  <motion.div
                    id="category-submenu"
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    onPointerEnter={keepCategoryOpen}
                    onPointerLeave={(event) => scheduleCategoryClose(event.pointerType)}
                    className="absolute -left-4 -right-4 top-full z-50 sm:-left-6 sm:-right-6 lg:-left-10 lg:-right-10"
                  >
                    <div className="mx-4 max-h-[68vh] overflow-y-auto rounded-b-2xl border border-t-0 border-ink-100 bg-white p-5 shadow-[0_24px_50px_-24px_rgba(31,27,36,0.35)] sm:mx-6 sm:p-6 lg:mx-10">
                      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
                            <CategoryIcon slug={openCategory.slug} className="h-5 w-5" />
                          </span>
                          <div>
                            <p className="font-display text-[15px] font-bold text-ink-900">
                              <span data-bg-ignore="true">{openCategory.name}</span>
                            </p>
                            <p className="max-w-xl text-[12px] leading-relaxed text-ink-500">
                              {openCategory.description || (
                                <span data-bg-field="ui.subcategoryEmptyText">
                                  {ui.subcategoryEmptyText}
                                </span>
                              )}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/products?category=${openCategory.slug}`}
                            onClick={() => setOpenCategoryId(null)}
                            className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-brand-700"
                          >
                            <span data-bg-field="ui.viewAllPrefix">{ui.viewAllPrefix}</span>{' '}
                            <span data-bg-ignore="true">{openCategory.name}</span>
                            <ChevronRight className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => setOpenCategoryId(null)}
                            aria-label="Close subcategories"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-ink-100 text-ink-500 transition-colors hover:bg-ink-50 hover:text-ink-900"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                        {openCategoryChildren.map((child) => {
                          const grandchildren = getChildCategories(categories, child.id);
                          const childSelected = activeCategory === child.slug;
                          return (
                            <div
                              key={child.id}
                              className={`rounded-xl border p-3 transition-colors ${
                                childSelected
                                  ? 'border-brand-600 bg-brand-50/70 ring-1 ring-brand-600'
                                  : 'border-ink-100 bg-ink-50/60 hover:border-brand-200 hover:bg-brand-50/40'
                              }`}
                            >
                              <Link
                                href={`/products?category=${child.slug}`}
                                onClick={() => setOpenCategoryId(null)}
                                className="group flex items-start gap-2.5"
                              >
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-brand-600 shadow-sm ring-1 ring-ink-100 transition-colors group-hover:bg-brand-600 group-hover:text-white">
                                  <CategoryIcon slug={child.slug} className="h-4 w-4" />
                                </span>
                                <span className="min-w-0 flex-1">
                                  <span className="block font-display text-[13px] font-bold leading-snug text-ink-900 transition-colors group-hover:text-brand-700">
                                    {child.name}
                                  </span>
                                  {child.description && (
                                    <span className="mt-0.5 line-clamp-2 block text-[11px] leading-snug text-ink-500">
                                      {child.description}
                                    </span>
                                  )}
                                </span>
                              </Link>
                              {grandchildren.length > 0 && (
                                <ul className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 border-t border-ink-100/80 pl-[42px] pt-2">
                                  {grandchildren.map((grandchild) => (
                                    <li key={grandchild.id}>
                                      <Link
                                        href={`/products?category=${grandchild.slug}`}
                                        onClick={() => setOpenCategoryId(null)}
                                        className={`text-[11.5px] transition-colors ${
                                          activeCategory === grandchild.slug
                                            ? 'font-semibold text-brand-700 underline'
                                            : 'text-ink-500 hover:text-brand-600'
                                        }`}
                                      >
                                        {grandchild.name}
                                      </Link>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </nav>
          </div>
        </div>
      </header>

      {/* ============ Mobile menu drawer ============ */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 bg-ink-900/50 backdrop-blur-sm"
              onClick={closeMobileMenu}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 270 }}
              className="relative flex h-full w-[90%] max-w-[390px] flex-col bg-white shadow-2xl"
            >
              <div className="relative overflow-hidden bg-ink-900 px-5 pb-5 pt-5 text-white">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-12 -top-16 h-40 w-40 rounded-full bg-brand-600/40 blur-3xl"
                />
                <div className="relative flex items-center justify-between gap-3">
                  <BrandMark settings={settings} tone="light" alwaysShowName />
                  <button
                    type="button"
                    onClick={closeMobileMenu}
                    aria-label="Close menu"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white transition-colors hover:bg-white/20"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <p
                  data-bg-field="ui.mobileMenuIntro"
                  className="relative mt-5 max-w-[250px] text-[12.5px] leading-relaxed text-white/70"
                >
                  {ui.mobileMenuIntro}
                </p>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-5">
                <nav aria-label="Mobile navigation" className="space-y-0.5">
                  {visibleLinks.map((link) => (
                    <Link
                      key={`${link.label}-${link.href}`}
                      href={link.href}
                      data-bg-field={`links.${link.idx}.label`}
                      onClick={closeMobileMenu}
                      className="flex items-center justify-between rounded-lg px-3 py-3 font-display text-[15px] font-bold text-ink-900 transition-colors hover:bg-brand-50 hover:text-brand-700"
                    >
                      {link.label}
                      <ChevronRight className="h-4 w-4 text-ink-400" />
                    </Link>
                  ))}
                </nav>

                {shopCategories.length > 0 && (
                  <div className="mt-6">
                    <div className="mb-3 flex items-center justify-between">
                      <p
                        data-bg-field="ui.shopByCategory"
                        className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-500"
                      >
                        {ui.shopByCategory}
                      </p>
                      <Link
                        href="/categories"
                        onClick={closeMobileMenu}
                        className="text-[12px] font-semibold text-brand-600"
                      >
                        <span data-bg-field="ui.viewAllPrefix">{ui.viewAllPrefix}</span>
                      </Link>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {shopCategories.map((cat) => {
                        const selected = isCategorySelected(cat);
                        const children = getChildCategories(categories, cat.id);
                        const hasChildren = children.length > 0;
                        const isOpen = mobileOpenCategoryId === cat.id;
                        const cardClass = `group flex w-full min-h-[62px] items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all ${
                          selected || isOpen
                            ? 'border-brand-600 bg-brand-50 ring-1 ring-brand-600'
                            : 'border-ink-100 bg-white hover:border-brand-200 hover:bg-brand-50/50'
                        }`;
                        const cardContent = (
                          <>
                            <span
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
                                selected || isOpen
                                  ? 'bg-brand-600 text-white'
                                  : 'bg-ink-50 text-brand-600 group-hover:bg-brand-600 group-hover:text-white'
                              }`}
                            >
                              <CategoryIcon slug={cat.slug} className="h-[18px] w-[18px]" />
                            </span>
                            <span
                              className={`min-w-0 flex-1 text-[12px] font-semibold leading-snug ${
                                selected || isOpen ? 'text-brand-700' : 'text-ink-900'
                              }`}
                            >
                              <span data-bg-ignore="true">{cat.name}</span>
                            </span>
                            {hasChildren && (
                              <ChevronDown
                                className={`h-4 w-4 shrink-0 text-ink-400 transition-transform duration-200 ${
                                  isOpen ? 'rotate-180 text-brand-600' : ''
                                }`}
                              />
                            )}
                          </>
                        );

                        if (!hasChildren) {
                          return (
                            <Link
                              key={cat.id}
                              href={`/products?category=${cat.slug}`}
                              onClick={closeMobileMenu}
                              aria-current={selected ? 'page' : undefined}
                              className={cardClass}
                            >
                              {cardContent}
                            </Link>
                          );
                        }

                        return (
                          <div key={cat.id} className={isOpen ? 'col-span-2' : ''}>
                            <button
                              type="button"
                              onClick={() =>
                                setMobileOpenCategoryId((current) =>
                                  current === cat.id ? null : cat.id
                                )
                              }
                              aria-expanded={isOpen}
                              className={cardClass}
                            >
                              {cardContent}
                            </button>
                            <AnimatePresence initial={false}>
                              {isOpen && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                                  className="overflow-hidden"
                                >
                                  <div className="mt-1.5 rounded-xl border border-ink-100 bg-ink-50/70 p-2">
                                    <Link
                                      href={`/products?category=${cat.slug}`}
                                      onClick={closeMobileMenu}
                                      className="flex items-center justify-between rounded-lg px-2 py-2 text-[12px] font-semibold text-brand-700 transition-colors hover:bg-white"
                                    >
                                      <span data-bg-field="ui.viewAllPrefix">{ui.viewAllPrefix}</span>{' '}
                                      <span data-bg-ignore="true">{cat.name}</span>
                                      <ChevronRight className="h-3.5 w-3.5" />
                                    </Link>
                                    <div className="mt-0.5 space-y-0.5">
                                      {children.map((child) => {
                                        const grandchildren = getChildCategories(categories, child.id);
                                        return (
                                          <div key={child.id} className="py-0.5">
                                            <Link
                                              href={`/products?category=${child.slug}`}
                                              onClick={closeMobileMenu}
                                              className="flex items-center gap-2 rounded-lg px-2 py-2 text-[12px] font-medium text-ink-700 transition-colors hover:bg-white hover:text-brand-700"
                                            >
                                              <CategoryIcon
                                                slug={child.slug}
                                                className="h-4 w-4 shrink-0 text-brand-600"
                                              />
                                              {child.name}
                                            </Link>
                                            {grandchildren.length > 0 && (
                                              <div className="mb-1 ml-8 flex flex-wrap gap-x-3 gap-y-1">
                                                {grandchildren.map((grandchild) => (
                                                  <Link
                                                    key={grandchild.id}
                                                    href={`/products?category=${grandchild.slug}`}
                                                    onClick={closeMobileMenu}
                                                    className="text-[11.5px] text-ink-500 transition-colors hover:text-brand-600"
                                                  >
                                                    {grandchild.name}
                                                  </Link>
                                                ))}
                                              </div>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="mt-6 rounded-xl border border-ink-100 bg-ink-50/70 p-4">
                  <p
                    data-bg-field="ui.mobileHelpTitle"
                    className="font-display text-[13px] font-bold text-ink-900"
                  >
                    {ui.mobileHelpTitle}
                  </p>
                  <p
                    data-bg-field="ui.mobileHelpBody"
                    className="mt-1 text-[12px] leading-relaxed text-ink-500"
                  >
                    {ui.mobileHelpBody}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {whatsappHref && (
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={closeMobileMenu}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1FA855] px-3.5 text-[12px] font-semibold text-white"
                      >
                        <MessageCircle className="h-4 w-4" />
                        <span data-bg-field="ui.whatsappLabel">{ui.whatsappLabel}</span>
                      </a>
                    )}
                    <Link
                      href="/contact"
                      onClick={closeMobileMenu}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3.5 text-[12px] font-semibold text-ink-900"
                    >
                      <span data-bg-field="ui.contactLabel">{ui.contactLabel}</span>
                    </Link>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 border-t border-ink-100 px-5 py-4">
                <Link
                  href="/account"
                  onClick={closeMobileMenu}
                  className="inline-flex h-11 flex-1 items-center justify-center rounded-lg bg-brand-600 text-[13px] font-semibold text-white"
                >
                  <span data-bg-field={user ? 'ui.myAccount' : 'ui.signIn'}>
                    {user ? ui.myAccount : ui.signIn}
                  </span>
                </Link>
                <Link
                  href="/account/wishlist"
                  onClick={closeMobileMenu}
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border border-ink-200 px-4 text-[13px] font-semibold text-ink-900"
                >
                  <Heart className="h-4 w-4 text-brand-600" />
                  <span data-bg-field="ui.wishlist">{ui.wishlist}</span>
                </Link>
                {user && (
                  <Link
                    href="/admin"
                    onClick={closeMobileMenu}
                    className="inline-flex h-11 items-center justify-center rounded-lg border border-ink-200 px-3 text-[12px] font-semibold text-ink-700"
                  >
                    <span data-bg-field="ui.admin">{ui.admin}</span>
                  </Link>
                )}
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
