import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Facebook,
  Instagram,
  Mail,
  MapPin,
  Music2,
  Phone,
  Youtube,
} from 'lucide-react';
import type { Category, SiteSettings } from '@/types';
import { getStorefrontCategoryGroups } from '@/lib/categories';
import {
  DEFAULT_FOOTER_CONTENT,
  type FooterContent,
} from '@/lib/storefront-content';

interface FooterProps {
  settings: SiteSettings;
  categories?: Category[];
  content?: FooterContent;
}

export function Footer({ settings, categories = [], content }: FooterProps) {
  const year = new Date().getFullYear();
  const topCategories = getStorefrontCategoryGroups(categories);
  const copy = content
    ? {
        ...DEFAULT_FOOTER_CONTENT,
        ...content,
        companyLinks: content.companyLinks ?? DEFAULT_FOOTER_CONTENT.companyLinks,
        helpLinks: content.helpLinks ?? DEFAULT_FOOTER_CONTENT.helpLinks,
        payments: content.payments ?? DEFAULT_FOOTER_CONTENT.payments,
      }
    : DEFAULT_FOOTER_CONTENT;
  // Autosaved drafts may temporarily include blank rows; skip them when rendering.
  const companyLinks = copy.companyLinks
    .map((link, idx) => ({ link, idx }))
    .filter(({ link }) => link.label?.trim() && link.href?.trim());
  const helpLinks = copy.helpLinks
    .map((link, idx) => ({ link, idx }))
    .filter(({ link }) => link.label?.trim() && link.href?.trim());
  const payments = copy.payments
    .map((label, idx) => ({ label, idx }))
    .filter(({ label }) => label?.trim());

  const socialLinks = [
    { href: settings.social_instagram, label: 'Instagram', Icon: Instagram },
    { href: settings.social_facebook, label: 'Facebook', Icon: Facebook },
    { href: settings.social_tiktok, label: 'TikTok', Icon: Music2 },
    { href: settings.social_youtube, label: 'YouTube', Icon: Youtube },
  ].filter((item) => Boolean(item.href));

  return (
    <footer className="relative mt-auto overflow-hidden bg-[#1B1524] text-white">
      {/* Brand accent line */}
      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-r from-royal_purple via-champagne_gold to-royal_purple"
      />

      {/* Ambient depth */}
      <div aria-hidden="true" className="hero-grid-light pointer-events-none absolute inset-0 opacity-70" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-royal_purple/35 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 left-1/4 h-72 w-72 rounded-full bg-champagne_gold/10 blur-3xl"
      />

      <div className="relative mx-auto max-w-container px-5 py-12 sm:px-6 lg:px-10 lg:py-16">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-12 lg:gap-8">
          {/* Brand */}
          <div className="space-y-4 lg:col-span-4">
            <Link href="/" className="inline-flex items-center gap-3" aria-label={`${settings.site_name} home`}>
              <span className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white p-1 shadow-[0_12px_26px_-12px_rgba(0,0,0,0.7)] ring-1 ring-white/20">
                {settings.logo_url ? (
                  <Image
                    src={settings.logo_url}
                    alt={settings.site_name}
                    width={48}
                    height={48}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span className="flex h-full w-full items-center justify-center rounded-xl bg-royal_purple font-display text-[17px] font-extrabold text-white">
                    B
                  </span>
                )}
              </span>
              <span className="flex flex-col leading-none">
                <span className="font-display text-[18px] font-extrabold tracking-tight text-white">
                  {settings.site_name}
                </span>
                {settings.tagline && (
                  <span className="mt-1.5 text-[9.5px] font-semibold uppercase tracking-[0.18em] text-champagne_gold">
                    {settings.tagline}
                  </span>
                )}
              </span>
            </Link>

            <p
              data-bg-field="description"
              className="max-w-sm text-[13.5px] leading-relaxed text-white/60"
            >
              {copy.description}
            </p>

            <div className="space-y-2.5 pt-1 text-[13px] text-white/65">
              {settings.contact_phone && (
                <a
                  href={`tel:${settings.contact_phone}`}
                  className="flex items-center gap-2.5 transition-colors hover:text-champagne_gold"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.06] text-champagne_gold">
                    <Phone className="h-3.5 w-3.5" />
                  </span>
                  {settings.contact_phone}
                </a>
              )}
              {settings.contact_email && (
                <a
                  href={`mailto:${settings.contact_email}`}
                  className="flex items-center gap-2.5 break-all transition-colors hover:text-champagne_gold"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.06] text-champagne_gold">
                    <Mail className="h-3.5 w-3.5" />
                  </span>
                  {settings.contact_email}
                </a>
              )}
              {settings.business_address && (
                <p className="flex items-start gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.06] text-champagne_gold">
                    <MapPin className="h-3.5 w-3.5" />
                  </span>
                  <span className="pt-0.5">{settings.business_address}</span>
                </p>
              )}
              {settings.business_hours && (
                <p className="pl-[38px] text-[12px] text-white/45">{settings.business_hours}</p>
              )}
            </div>
          </div>

          {/* Shop */}
          <div className="space-y-3.5 lg:col-span-3">
            <h3
              data-bg-field="shopTitle"
              className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-champagne_gold"
            >
              {copy.shopTitle}
            </h3>
            <ul className="grid grid-cols-1 gap-2.5 text-[13.5px] sm:grid-cols-1">
              <li>
                <Link
                  href="/products"
                  data-bg-field="shopAllLabel"
                  className="inline-flex text-white/65 transition-colors hover:translate-x-0.5 hover:text-white"
                >
                  {copy.shopAllLabel}
                </Link>
              </li>
              {topCategories.map((cat) => (
                <li key={cat.id}>
                  <Link
                    href={`/products?category=${cat.slug}`}
                    className="inline-flex text-white/65 transition-colors hover:translate-x-0.5 hover:text-white"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company */}
          <div className="space-y-3.5 lg:col-span-2">
            <h3
              data-bg-field="companyTitle"
              className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-champagne_gold"
            >
              {copy.companyTitle}
            </h3>
            <ul className="space-y-2.5 text-[13.5px]">
              {companyLinks.map(({ link, idx }) => (
                <li key={`${link.href}-${idx}`}>
                  <Link
                    href={link.href}
                    data-bg-field={`companyLinks.${idx}.label`}
                    className="inline-flex text-white/65 transition-colors hover:translate-x-0.5 hover:text-white"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Help & policies */}
          <div className="space-y-3.5 lg:col-span-3">
            <h3
              data-bg-field="helpTitle"
              className="font-display text-[11px] font-bold uppercase tracking-[0.16em] text-champagne_gold"
            >
              {copy.helpTitle}
            </h3>
            <ul className="space-y-2.5 text-[13.5px]">
              {helpLinks.map(({ link, idx }) => (
                <li key={`${link.href}-${idx}`}>
                  <Link
                    href={link.href}
                    data-bg-field={`helpLinks.${idx}.label`}
                    className="inline-flex text-white/65 transition-colors hover:translate-x-0.5 hover:text-white"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>

            {socialLinks.length > 0 && (
              <div className="flex items-center gap-2 pt-2">
                {socialLinks.map(({ href, label, Icon }) => (
                  <a
                    key={label}
                    href={href || '#'}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={label}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] text-white/70 transition-all hover:-translate-y-0.5 hover:border-champagne_gold/50 hover:text-champagne_gold"
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="mt-11 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-[12.5px] text-white/50 md:flex-row">
          <p className="text-center md:text-left">
            &copy; {year} {settings.site_name}.{' '}
            <span data-bg-field="rightsText">{copy.rightsText}</span>
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {payments.map(({ label, idx }) => (
              <span
                key={`${label}-${idx}`}
                data-bg-field={`payments.${idx}`}
                className="rounded-lg border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-white/65"
              >
                {label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
