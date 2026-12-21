'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  Heart,
  Menu,
  Search,
  ShoppingCart,
  User,
  X,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { CartDrawer } from '@/components/storefront/CartDrawer';
import { SearchModal } from '@/components/storefront/SearchModal';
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

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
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

  return (
    <>
      {settings.announcement_bar_active && settings.announcement_bar_text && (
        <div
          style={{ backgroundColor: settings.announcement_bar_color || '#5B2E91' }}
          className="text-white text-center py-2 px-4 text-[12px] sm:text-[13px] font-medium"
        >
          {settings.announcement_bar_link ? (
            <Link href={settings.announcement_bar_link} className="hover:underline underline-offset-2">
              {settings.announcement_bar_text}
            </Link>
          ) : (
            <span>{settings.announcement_bar_text}</span>
          )}
        </div>
      )}

      <header
        className={`sticky top-0 z-40 bg-white/95 backdrop-blur-md transition-shadow duration-200 border-b border-border-subtle ${
          scrolled ? 'shadow-header' : ''
        }`}
      >
        <div className="max-w-container mx-auto h-[68px] px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-text-primary hover:bg-soft_lavender_grey cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link href="/" className="flex items-center gap-2 shrink-0" aria-label={`${settings.site_name} home`}>
              {settings.logo_url ? (
                <Image
                  src={settings.logo_url}
                  alt={settings.site_name}
                  width={150}
                  height={40}
                  className="h-9 w-auto object-contain"
                  priority
                />
              ) : (
                <span className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-lg bg-royal_purple text-white flex items-center justify-center font-display font-extrabold text-[15px]">
                    B
                  </span>
                  <span className="font-display font-extrabold text-[17px] sm:text-[19px] tracking-tight text-text-primary leading-none">
                    Blazing <span className="text-royal_purple">Gadgets</span> Hub
                  </span>
                </span>
              )}
            </Link>
          </div>

          <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-1">
            {navLinks.map((link) => {
              const isCategories = /categories/i.test(link.label);
              if (!isCategories) {
                return (
                  <Link
                    key={`${link.label}-${link.href}`}
                    href={link.href}
                    className="px-3.5 py-2 rounded-lg text-[14px] font-medium text-text-secondary hover:text-royal_purple hover:bg-royal_purple-soft transition-colors"
                  >
                    {link.label}
                  </Link>
                );
              }
              return (
                <div
                  key={`${link.label}-${link.href}`}
                  className="relative"
                  onMouseEnter={() => setCategoriesOpen(true)}
                  onMouseLeave={() => setCategoriesOpen(false)}
                >
                  <Link
                    href={link.href}
                    className="flex items-center gap-1 px-3.5 py-2 rounded-lg text-[14px] font-medium text-text-secondary hover:text-royal_purple hover:bg-royal_purple-soft transition-colors"
                    aria-expanded={categoriesOpen}
                  >
                    {link.label}
                    <ChevronDown className="w-3.5 h-3.5" />
                  </Link>
                  <AnimatePresence>
                    {categoriesOpen && topCategories.length > 0 && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 6 }}
                        transition={{ duration: 0.15 }}
                        className="absolute left-0 top-full pt-2 w-[560px] z-50"
                      >
                        <div className="bg-white rounded-2xl border border-border-subtle shadow-card-hover p-4 grid grid-cols-2 gap-1">
                          {topCategories.map((cat) => {
                            const children = categories.filter((c) => c.parent_id === cat.id);
                            return (
                              <div key={cat.id} className="p-2 rounded-xl hover:bg-royal_purple-soft/60">
                                <Link
                                  href={`/products?category=${cat.slug}`}
                                  onClick={() => setCategoriesOpen(false)}
                                  className="block text-[14px] font-semibold text-text-primary hover:text-royal_purple"
                                >
                                  {cat.name}
                                </Link>
                                {children.length > 0 && (
                                  <p className="text-[12px] text-text-secondary mt-0.5 leading-snug">
                                    {children.slice(0, 3).map((c) => c.name).join(' · ')}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                          <Link
                            href="/categories"
                            onClick={() => setCategoriesOpen(false)}
                            className="col-span-2 mt-1 px-3 py-2 text-[13px] font-semibold text-royal_purple hover:underline"
                          >
                            {ui.viewAllCategories} →
                          </Link>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </nav>

          <div className="flex items-center gap-0.5 sm:gap-1">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search products"
              className="p-2.5 rounded-lg text-text-primary hover:bg-soft_lavender_grey transition-colors cursor-pointer"
            >
              <Search className="w-[19px] h-[19px]" />
            </button>

            <Link
              href="/account/wishlist"
              aria-label="Wishlist"
              className="hidden sm:flex p-2.5 rounded-lg text-text-primary hover:bg-soft_lavender_grey transition-colors"
            >
              <Heart className="w-[19px] h-[19px]" />
            </Link>

            <Link
              href={user ? '/account' : '/account/login'}
              aria-label="Account"
              className="p-2.5 rounded-lg text-text-primary hover:bg-soft_lavender_grey transition-colors"
            >
              <User className="w-[19px] h-[19px]" />
            </Link>

            <motion.button
              ref={cartIconRef}
              animate={cartBadgeControls}
              type="button"
              onClick={openCart}
              aria-label="Open shopping cart"
              className="relative p-2.5 rounded-lg text-text-primary hover:bg-soft_lavender_grey transition-colors cursor-pointer"
            >
              <ShoppingCart className="w-[19px] h-[19px]" />
              {itemCount > 0 && (
                <span className="absolute top-1 right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-royal_purple text-white text-[10px] font-bold flex items-center justify-center">
                  {itemCount}
                </span>
              )}
              <AnimatePresence>
                {showPlusOne && (
                  <motion.span
                    initial={{ opacity: 0, scale: 0.5, y: 6 }}
                    animate={{ opacity: 1, scale: 1, y: -12 }}
                    exit={{ opacity: 0, scale: 0.6, y: -20 }}
                    transition={{ duration: 0.3 }}
                    className="absolute -top-2 right-0 text-[11px] font-bold text-royal_purple pointer-events-none"
                  >
                    +1
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 bg-white flex flex-col lg:hidden"
          >
            <div className="flex items-center justify-between px-5 h-[68px] border-b border-border-subtle">
              <span className="font-display font-extrabold text-[18px] text-text-primary">
                Blazing <span className="text-royal_purple">Gadgets</span> Hub
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="p-2 rounded-lg text-text-primary hover:bg-soft_lavender_grey cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-6 space-y-8">
              <nav className="flex flex-col gap-1">
                {navLinks.map((link) => (
                  <Link
                    key={`${link.label}-${link.href}`}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="px-3 py-3 rounded-xl font-display font-bold text-[18px] text-text-primary hover:bg-royal_purple-soft hover:text-royal_purple transition-colors"
                  >
                    {link.label}
                  </Link>
                ))}
              </nav>

              {topCategories.length > 0 && (
                <div>
                  <p className="px-3 text-[12px] font-semibold uppercase tracking-wide text-text-secondary mb-2">
                    {ui.shopByCategory}
                  </p>
                  <div className="flex flex-col gap-1">
                    {topCategories.map((cat) => (
                      <Link
                        key={cat.id}
                        href={`/products?category=${cat.slug}`}
                        onClick={() => setMobileMenuOpen(false)}
                        className="px-3 py-2.5 rounded-xl text-[15px] font-medium text-text-primary hover:bg-royal_purple-soft hover:text-royal_purple transition-colors"
                      >
                        {cat.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-4 border-t border-border-subtle flex items-center justify-between text-[14px]">
              <Link
                href={user ? '/account' : '/account/login'}
                onClick={() => setMobileMenuOpen(false)}
                className="font-medium text-royal_purple"
              >
                {user ? ui.myAccount : ui.signIn}
              </Link>
              <Link
                href="/account/wishlist"
                onClick={() => setMobileMenuOpen(false)}
                className="font-medium text-text-secondary"
              >
                {ui.wishlist}
              </Link>
            </div>
          </motion.div>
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
