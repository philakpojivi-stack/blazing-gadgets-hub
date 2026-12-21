import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Instagram, Facebook, Music2, Youtube, Mail, Phone } from 'lucide-react';
import type { Category, SiteSettings } from '@/types';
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
  const topCategories = categories.filter((c) => !c.parent_id);
  const copy = content
    ? {
        ...DEFAULT_FOOTER_CONTENT,
        ...content,
        companyLinks: content.companyLinks ?? DEFAULT_FOOTER_CONTENT.companyLinks,
        helpLinks: content.helpLinks ?? DEFAULT_FOOTER_CONTENT.helpLinks,
        payments: content.payments ?? DEFAULT_FOOTER_CONTENT.payments,
      }
    : DEFAULT_FOOTER_CONTENT;

  return (
    <footer className="bg-soft_lavender_grey border-t border-border-subtle mt-auto text-text-primary">
      <div className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-14 lg:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-4 space-y-4">
            <Link href="/" className="inline-flex items-center gap-2">
              {settings.logo_url ? (
                <Image
                  src={settings.logo_url}
                  alt={settings.site_name}
                  width={150}
                  height={40}
                  className="h-9 w-auto object-contain"
                />
              ) : (
                <span className="flex items-center gap-2">
                  <span className="w-9 h-9 rounded-lg bg-royal_purple text-white flex items-center justify-center font-display font-extrabold">
                    B
                  </span>
                  <span className="font-display font-extrabold text-[19px] tracking-tight">
                    Blazing <span className="text-royal_purple">Gadgets</span> Hub
                  </span>
                </span>
              )}
            </Link>
            {settings.tagline && (
              <p className="text-[15px] font-semibold text-royal_purple">{settings.tagline}</p>
            )}
            <p className="text-[14px] text-text-secondary leading-relaxed max-w-sm">
              {copy.description}
            </p>
            <div className="text-[13px] text-text-secondary space-y-2 pt-1">
              {settings.contact_phone && (
                <a href={`tel:${settings.contact_phone}`} className="flex items-center gap-2 hover:text-royal_purple">
                  <Phone className="w-4 h-4" /> {settings.contact_phone}
                </a>
              )}
              {settings.contact_email && (
                <a href={`mailto:${settings.contact_email}`} className="flex items-center gap-2 hover:text-royal_purple break-all">
                  <Mail className="w-4 h-4 shrink-0" /> {settings.contact_email}
                </a>
              )}
              {settings.business_address && <p>{settings.business_address}</p>}
              {settings.business_hours && <p>{settings.business_hours}</p>}
            </div>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="font-display text-[14px] font-bold text-text-primary">{copy.shopTitle}</h3>
            <ul className="space-y-2 text-[14px]">
              <li>
                <Link href="/products" className="text-text-secondary hover:text-royal_purple transition-colors">
                  {copy.shopAllLabel}
                </Link>
              </li>
              {topCategories.map((cat) => (
                <li key={cat.id}>
                  <Link
                    href={`/products?category=${cat.slug}`}
                    className="text-text-secondary hover:text-royal_purple transition-colors"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <h3 className="font-display text-[14px] font-bold text-text-primary">{copy.companyTitle}</h3>
            <ul className="space-y-2 text-[14px]">
              {copy.companyLinks.map((link, idx) => (
                <li key={`${link.href}-${idx}`}>
                  <Link href={link.href} className="text-text-secondary hover:text-royal_purple">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <h3 className="font-display text-[14px] font-bold text-text-primary">{copy.helpTitle}</h3>
            <ul className="space-y-2 text-[14px]">
              {copy.helpLinks.map((link, idx) => (
                <li key={`${link.href}-${idx}`}>
                  <Link href={link.href} className="text-text-secondary hover:text-royal_purple">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="flex items-center gap-2 pt-2">
              {settings.social_instagram && (
                <a href={settings.social_instagram} target="_blank" rel="noreferrer" aria-label="Instagram" className="w-9 h-9 rounded-lg bg-white border border-border-subtle flex items-center justify-center text-text-secondary hover:text-royal_purple">
                  <Instagram className="w-4 h-4" />
                </a>
              )}
              {settings.social_facebook && (
                <a href={settings.social_facebook} target="_blank" rel="noreferrer" aria-label="Facebook" className="w-9 h-9 rounded-lg bg-white border border-border-subtle flex items-center justify-center text-text-secondary hover:text-royal_purple">
                  <Facebook className="w-4 h-4" />
                </a>
              )}
              {settings.social_tiktok && (
                <a href={settings.social_tiktok} target="_blank" rel="noreferrer" aria-label="TikTok" className="w-9 h-9 rounded-lg bg-white border border-border-subtle flex items-center justify-center text-text-secondary hover:text-royal_purple">
                  <Music2 className="w-4 h-4" />
                </a>
              )}
              {settings.social_youtube && (
                <a href={settings.social_youtube} target="_blank" rel="noreferrer" aria-label="YouTube" className="w-9 h-9 rounded-lg bg-white border border-border-subtle flex items-center justify-center text-text-secondary hover:text-royal_purple">
                  <Youtube className="w-4 h-4" />
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-border-subtle flex flex-col md:flex-row items-center justify-between gap-4 text-[13px] text-text-secondary">
          <p>
            &copy; {year} {settings.site_name}. {copy.rightsText}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 text-[12px] font-medium">
            {copy.payments.map((label, idx) => (
              <span key={`${label}-${idx}`} className="px-2.5 py-1 rounded-md bg-white border border-border-subtle">
                {label}
              </span>
            ))}
            <Link
              href="/admin/login"
              className="px-2.5 py-1 rounded-md text-text-secondary hover:text-royal_purple hover:bg-white border border-transparent hover:border-border-subtle transition-colors"
            >
              Admin Login
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
