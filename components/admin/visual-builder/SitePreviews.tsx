'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  BadgeCheck,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  Globe,
  Landmark,
  Mail,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Search,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import type { Category, SiteSettings } from '@/types';
import type {
  AboutContent,
  ContactContent,
  NavigationContent,
  OrderContent,
  PoliciesContent,
  PolicySlug,
  ShopContent,
} from '@/lib/storefront-content';

/* -------------------------------------------------------------------------- */
/* Shared bits                                                                */
/* -------------------------------------------------------------------------- */

const Card = ({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) => (
  <div
    className={`rounded-2xl border border-border-subtle bg-white p-6 shadow-[0_10px_30px_-24px_rgba(31,27,36,0.35)] ${className}`}
  >
    {children}
  </div>
);

const PreviewNote = ({ children }: { children: React.ReactNode }) => (
  <p className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-royal_purple">
    <BadgeCheck className="h-3.5 w-3.5" /> {children}
  </p>
);

/* -------------------------------------------------------------------------- */
/* Shop: categories index preview                                             */
/* -------------------------------------------------------------------------- */

export function CategoriesPreview({
  content,
  categories,
  counts,
}: {
  content: ShopContent;
  categories: Category[];
  counts: Record<string, number>;
}) {
  const page = content.categoriesPage;
  const top = categories.filter((cat) => !cat.parent_id);
  const plural = page.productPlural || 'products';
  return (
    <div className="mx-auto max-w-container px-5 py-12 sm:px-6 lg:px-10 lg:py-20">
      <div className="mb-10 max-w-2xl">
        <p
          data-bg-field="categoriesPage.eyebrow"
          className="mb-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-royal_purple"
        >
          {page.eyebrow}
        </p>
        <h1
          data-bg-field="categoriesPage.title"
          className="mb-3 font-display text-[32px] font-extrabold leading-[1.1] tracking-tight text-text-primary sm:text-[42px]"
        >
          {page.title}
        </h1>
        <p
          data-bg-field="categoriesPage.intro"
          className="whitespace-pre-line text-[15px] leading-relaxed text-text-secondary"
        >
          {page.intro}
        </p>
      </div>

      {top.length === 0 ? (
        <p
          data-bg-field="categoriesPage.emptyText"
          className="py-10 text-center text-[15px] text-text-secondary"
        >
          {page.emptyText}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {top.map((cat) => {
            const count = counts[cat.id] ?? 0;
            return (
              <div
                key={cat.id}
                className="group flex flex-col gap-3 rounded-2xl border border-border-subtle bg-white p-5 shadow-card"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-royal_purple-soft font-display text-[16px] font-bold text-royal_purple">
                  {cat.name.slice(0, 1)}
                </span>
                <div>
                  <h2 className="font-display text-[17px] font-bold text-text-primary">
                    {cat.name}
                  </h2>
                  {cat.description && (
                    <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-text-secondary">
                      {cat.description}
                    </p>
                  )}
                </div>
                <div className="mt-auto flex items-center justify-between border-t border-border-subtle pt-3">
                  <span className="text-[12.5px] text-text-secondary">
                    {count}{' '}
                    <span data-bg-field="categoriesPage.productSingular" className="sr-only">
                      {page.productSingular}
                    </span>
                    <span className="inline">
                      {count === 1 ? page.productSingular : plural}
                    </span>
                  </span>
                  <span
                    data-bg-field="categoriesPage.browseLabel"
                    className="text-[12.5px] font-semibold text-royal_purple"
                  >
                    {page.browseLabel}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* About preview                                                              */
/* -------------------------------------------------------------------------- */

export function AboutPreview({ content }: { content: AboutContent }) {
  return (
    <div className="mx-auto max-w-container space-y-16 px-5 py-12 sm:px-6 lg:px-10 lg:py-20">
      <div className="max-w-3xl space-y-4">
        <p
          data-bg-field="eyebrow"
          className="text-[12px] font-semibold uppercase tracking-[0.12em] text-royal_purple"
        >
          {content.eyebrow}
        </p>
        <h1
          data-bg-field="title"
          className="font-display text-[34px] font-extrabold leading-[1.1] tracking-tight text-text-primary sm:text-[46px]"
        >
          {content.title}
        </h1>
        <p
          data-bg-field="intro"
          className="whitespace-pre-line text-[16px] leading-relaxed text-text-secondary"
        >
          {content.intro}
        </p>
      </div>

      {content.image_url ? (
        <div
          data-bg-field="image_url"
          className="relative aspect-[16/7] w-full overflow-hidden rounded-2xl bg-soft_lavender_grey"
        >
          <Image
            src={content.image_url}
            alt={content.image_alt || content.title}
            fill
            unoptimized
            sizes="100vw"
            className="object-cover"
          />
        </div>
      ) : (
        <div className="flex aspect-[16/7] w-full items-center justify-center rounded-2xl border border-dashed border-border-subtle bg-soft_lavender_grey text-[13px] text-text-secondary">
          <span data-bg-field="image_alt">
            {content.image_alt || 'Add a hero image URL in the inspector'}
          </span>
        </div>
      )}

      {content.values.length > 0 && (
        <div className="space-y-6">
          <div className="max-w-2xl">
            <p
              data-bg-field="valuesEyebrow"
              className="mb-1.5 text-[12px] font-semibold uppercase tracking-[0.12em] text-royal_purple"
            >
              {content.valuesEyebrow}
            </p>
            <h2
              data-bg-field="valuesTitle"
              className="font-display text-[26px] font-extrabold leading-tight tracking-tight text-text-primary sm:text-[32px]"
            >
              {content.valuesTitle}
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {content.values.map((item, idx) => (
              <div
                key={`${item.title}-${idx}`}
                className="space-y-2.5 rounded-2xl border border-border-subtle bg-white p-6 shadow-card"
              >
                <span className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-royal_purple-soft text-royal_purple">
                  {idx % 3 === 0 ? (
                    <CheckCircle2 className="h-[18px] w-[18px]" />
                  ) : idx % 3 === 1 ? (
                    <ShieldCheck className="h-[18px] w-[18px]" />
                  ) : (
                    <Truck className="h-[18px] w-[18px]" />
                  )}
                </span>
                <h3
                  data-bg-field={`values.${idx}.title`}
                  className="font-display text-[18px] font-bold text-text-primary"
                >
                  {item.title}
                </h3>
                <p
                  data-bg-field={`values.${idx}.body`}
                  className="text-[14px] leading-relaxed text-text-secondary"
                >
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col justify-between gap-6 rounded-2xl bg-text-primary p-8 text-white sm:p-10 md:flex-row md:items-center">
        <div className="max-w-xl">
          <h2
            data-bg-field="ctaTitle"
            className="mb-2 font-display text-[22px] font-extrabold sm:text-[26px]"
          >
            {content.ctaTitle}
          </h2>
          <p data-bg-field="ctaBody" className="text-[14px] text-white/70">
            {content.ctaBody}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <span className="inline-flex h-12 items-center rounded-xl bg-royal_purple px-6 text-[14px] font-semibold text-white">
            <span data-bg-field="cta_text">{content.cta_text || 'Shop Now'}</span>
            <span className="sr-only"> {content.cta_link}</span>
          </span>
          <span className="inline-flex h-12 items-center rounded-xl bg-white/10 px-6 text-[14px] font-semibold text-white">
            <span data-bg-field="secondaryCtaText">
              {content.secondaryCtaText || 'Contact Us'}
            </span>
            <span className="sr-only"> {content.secondaryCtaLink}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Policies preview                                                           */
/* -------------------------------------------------------------------------- */

const POLICY_SLUGS: PolicySlug[] = ['shipping', 'returns', 'warranty', 'privacy', 'terms'];
const POLICY_LABELS: Record<PolicySlug, string> = {
  shipping: 'Shipping & Delivery',
  returns: 'Returns & Refunds',
  warranty: 'Warranty',
  privacy: 'Privacy Policy',
  terms: 'Terms & Conditions',
};

export function PoliciesPreview({
  content,
  slug,
}: {
  content: PoliciesContent;
  slug: PolicySlug;
}) {
  const policy = content[slug];
  return (
    <div className="mx-auto max-w-container px-5 py-10 sm:px-6 lg:px-10 lg:py-16">
      <nav aria-label="Breadcrumb" className="mb-5 text-[12px] text-text-secondary">
        <Link href="/" data-bg-ignore="true" className="hover:text-royal_purple">
          Home
        </Link>
        <span data-bg-ignore="true" className="mx-1.5">/</span>
        <span
          data-bg-field={`${slug}.title`}
          className="font-medium text-text-primary"
        >
          {policy.title}
        </span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
        <aside className="lg:col-span-3">
          <div className="sticky top-24 rounded-2xl border border-border-subtle bg-white p-4">
            <p
              data-bg-field="sidebarTitle"
              className="px-2 pb-2 text-[12px] font-semibold uppercase tracking-wide text-text-secondary"
            >
              {content.sidebarTitle}
            </p>
            <div className="flex flex-col gap-1">
              {POLICY_SLUGS.map((item) => (
                <span
                  key={item}
                  data-bg-field={`${item}.title`}
                  className={`rounded-lg px-3 py-2 text-[14px] font-medium ${
                    item === slug
                      ? 'bg-royal_purple text-white'
                      : 'text-text-secondary'
                  }`}
                >
                  {content[item]?.title || POLICY_LABELS[item]}
                </span>
              ))}
            </div>
          </div>
        </aside>

        <article className="min-w-0 max-w-3xl lg:col-span-9">
          <div className="mb-8 space-y-2 border-b border-border-subtle pb-6">
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-royal_purple">
              <span data-bg-field="lastUpdatedLabel">
                {content.lastUpdatedLabel || 'Last Updated:'}
              </span>{' '}
              <span data-bg-field={`${slug}.updated`}>{policy.updated}</span>
            </p>
            <h1
              data-bg-field={`${slug}.title`}
              className="font-display text-[30px] font-extrabold leading-tight tracking-tight text-text-primary sm:text-[38px]"
            >
              {policy.title}
            </h1>
          </div>

          <div className="space-y-8">
            {policy.sections.map((section, idx) => (
              <section key={`${section.heading}-${idx}`} className="space-y-2.5">
                <h2
                  data-bg-field={`${slug}.sections.${idx}.heading`}
                  className="font-display text-[20px] font-bold text-text-primary"
                >
                  {section.heading}
                </h2>
                <p
                  data-bg-field={`${slug}.sections.${idx}.body`}
                  className="whitespace-pre-line text-[15px] leading-relaxed text-text-secondary"
                >
                  {section.body}
                </p>
              </section>
            ))}
          </div>

          <div className="mt-10 rounded-2xl bg-soft_lavender_grey p-5 text-[14px] text-text-secondary">
            <span data-bg-field="support.textBefore">{content.support?.textBefore}</span>{' '}
            <span
              data-bg-field="support.linkLabel"
              className="font-semibold text-royal_purple hover:underline"
            >
              {content.support?.linkLabel || 'Contact our support team'}
            </span>
            <span data-bg-field="support.textAfter">{content.support?.textAfter}</span>
            <span className="sr-only" data-bg-ignore="true">{content.support?.linkHref}</span>
          </div>
        </article>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Navigation preview                                                         */
/* -------------------------------------------------------------------------- */

const NAV_UI_LABELS: Record<string, string> = {
  viewAllCategories: 'View all categories label',
  shopByCategory: 'Shop by category label',
  signIn: 'Sign in label',
  myAccount: 'My account label',
  wishlist: 'Wishlist label',
  admin: 'Admin label',
  allCategories: 'All categories button label',
  searchPlaceholder: 'Search placeholder',
  searchButton: 'Search button label',
  savedLabel: 'Saved caption',
  accountCaption: 'Account caption',
  cartCaption: 'Cart caption',
  cartLabel: 'Cart label',
  trackOrder: 'Track order label',
  browseCategoriesTitle: 'Browse categories heading',
  browseCategoriesSubtitle: 'Browse categories subtitle',
  categoriesEmptyText: 'Categories empty state',
  subcategoryEmptyText: 'Subcategory empty state',
  viewAllPrefix: 'View all prefix',
  mobileMenuIntro: 'Mobile menu intro',
  mobileHelpTitle: 'Mobile help heading',
  mobileHelpBody: 'Mobile help body',
  whatsappLabel: 'WhatsApp button label',
  contactLabel: 'Contact button label',
};

function NavLinkPreviewList({
  items,
  base,
}: {
  items: NavigationContent['links'];
  base: 'links' | 'primaryLinks';
}) {
  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border-subtle px-3 py-4 text-center text-[12.5px] text-text-secondary">
        No links yet — click “Add” in the inspector.
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {items.map((link, idx) => (
        <li
          key={idx}
          className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-ink-50/40 px-3 py-2.5"
        >
          <span
            data-bg-field={`${base}.${idx}.label`}
            className="text-[13px] font-semibold text-text-primary"
          >
            {link.label || 'Untitled link'}
          </span>
          <span
            data-bg-field={`${base}.${idx}.href`}
            className="truncate text-[12px] text-text-secondary"
          >
            {link.href || '/products'}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function NavigationPreview({ content }: { content: NavigationContent }) {
  const uiKeys = Object.keys(content.ui) as Array<keyof NavigationContent['ui']>;
  return (
    <div className="mx-auto max-w-container px-5 py-10 sm:px-6 lg:px-10">
      <PreviewNote>Header menu preview</PreviewNote>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="mb-1 font-display text-[17px] font-bold text-text-primary">
            Desktop primary navigation
          </h2>
          <p className="mb-4 text-[12.5px] leading-relaxed text-text-secondary">
            Shown in the main desktop navigation bar. Edit labels or URLs in the inspector.
          </p>
          <NavLinkPreviewList items={content.primaryLinks || []} base="primaryLinks" />
        </Card>
        <Card>
          <h2 className="mb-1 font-display text-[17px] font-bold text-text-primary">
            Mobile &amp; quick menu links
          </h2>
          <p className="mb-4 text-[12.5px] leading-relaxed text-text-secondary">
            Shown in the mobile menu drawer and the announcement-bar quick links.
          </p>
          <NavLinkPreviewList items={content.links || []} base="links" />
        </Card>
        <Card className="lg:col-span-2">
          <h2 className="mb-1 font-display text-[17px] font-bold text-text-primary">
            Header labels
          </h2>
          <p className="mb-4 text-[12.5px] leading-relaxed text-text-secondary">
            Button, search and menu labels used across the storefront header.
          </p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {uiKeys.map((key) => (
              <div
                key={key}
                className="rounded-xl border border-border-subtle bg-ink-50/40 px-3 py-2.5"
              >
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
                  {NAV_UI_LABELS[key] || key}
                </p>
                <p
                  data-bg-field={`ui.${key}`}
                  className="mt-0.5 whitespace-pre-line break-words text-[13px] font-semibold text-text-primary"
                >
                  {content.ui[key]}
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Order lookup + confirmation preview                                        */
/* -------------------------------------------------------------------------- */

function PreviewInput({
  label,
  field,
  placeholder,
  placeholderField,
}: {
  label: string;
  field: string;
  placeholder?: string;
  placeholderField: string;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-[13px] font-medium text-text-primary">
        <span data-bg-field={field}>{label}</span>
      </label>
      <div className="flex h-12 items-center rounded-xl border border-border-subtle bg-white px-4 text-[14px] text-text-secondary/70">
        <span data-bg-field={placeholderField}>{placeholder}</span>
      </div>
    </div>
  );
}

function StatusBlock({
  icon,
  title,
  titleField,
  body,
  bodyField,
  button,
  buttonField,
}: {
  icon: React.ReactNode;
  title: string;
  titleField: string;
  body: string;
  bodyField: string;
  button?: string;
  buttonField?: string;
}) {
  return (
    <div className="rounded-2xl border border-border-subtle bg-white p-5">
      <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-royal_purple-soft text-royal_purple">
        {icon}
      </div>
      <h3
        data-bg-field={titleField}
        className="font-display text-[17px] font-extrabold text-text-primary"
      >
        {title}
      </h3>
      <p
        data-bg-field={bodyField}
        className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-text-secondary"
      >
        {body}
      </p>
      {button && (
        <span className="mt-3 inline-flex h-9 items-center rounded-lg bg-royal_purple px-3.5 text-[12.5px] font-semibold text-white">
          <span data-bg-field={buttonField}>{button}</span>
        </span>
      )}
    </div>
  );
}

export function OrderPreview({ content }: { content: OrderContent }) {
  return (
    <div className="mx-auto max-w-container space-y-10 px-5 py-10 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-md">
        <div className="mb-8 text-center">
          <span className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-royal_purple-soft text-royal_purple">
            <Package className="h-7 w-7" />
          </span>
          <h1
            data-bg-field="lookupTitle"
            className="mb-2 font-display text-[30px] font-extrabold tracking-tight text-text-primary sm:text-[36px]"
          >
            {content.lookupTitle}
          </h1>
          <p
            data-bg-field="lookupIntro"
            className="whitespace-pre-line text-[14px] leading-relaxed text-text-secondary"
          >
            {content.lookupIntro}
          </p>
        </div>

        <div className="space-y-4 rounded-2xl border border-border-subtle bg-white p-6 shadow-card sm:p-8">
          <PreviewInput
            label={content.lookupOrderLabel}
            field="lookupOrderLabel"
            placeholder={content.lookupOrderPlaceholder}
            placeholderField="lookupOrderPlaceholder"
          />
          <PreviewInput
            label={content.lookupEmailLabel}
            field="lookupEmailLabel"
            placeholder={content.lookupEmailPlaceholder}
            placeholderField="lookupEmailPlaceholder"
          />
          <p className="text-[12.5px] text-destructive">
            <span data-bg-field="lookupNotFoundError">{content.lookupNotFoundError}</span>
          </p>
          <span className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-royal_purple text-[14px] font-semibold text-white">
            <Search className="h-4 w-4" />
            <span data-bg-field="lookupButton">{content.lookupButton}</span>
            <span className="sr-only">{content.lookupLoading}</span>
          </span>
          <p
            data-bg-field="lookupPrivacyNote"
            className="whitespace-pre-line text-[12px] leading-relaxed text-text-secondary"
          >
            {content.lookupPrivacyNote}
          </p>
        </div>

        <p className="mt-6 text-center text-[13px] text-text-secondary">
          <span data-bg-field="lookupAccountPrompt">{content.lookupAccountPrompt}</span>{' '}
          <span
            data-bg-field="lookupAccountLinkLabel"
            className="font-semibold text-royal_purple"
          >
            {content.lookupAccountLinkLabel}
          </span>
        </p>
      </div>

      <div>
        <PreviewNote>Bank transfer confirmation form</PreviewNote>
        <Card className="space-y-4">
          <h2
            data-bg-field="bankFormTitle"
            className="whitespace-pre-line font-display text-[19px] font-bold text-text-primary"
          >
            {content.bankFormTitle}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <PreviewInput
              label={content.bankPayerLabel}
              field="bankPayerLabel"
              placeholder={content.bankPayerPlaceholder}
              placeholderField="bankPayerPlaceholder"
            />
            <PreviewInput
              label={content.bankRefLabel}
              field="bankRefLabel"
              placeholder={content.bankRefPlaceholder}
              placeholderField="bankRefPlaceholder"
            />
          </div>
          <PreviewInput
            label={content.bankProofLabel}
            field="bankProofLabel"
            placeholder={content.bankProofPlaceholder}
            placeholderField="bankProofPlaceholder"
          />
          <p
            data-bg-field="bankProofNote"
            className="whitespace-pre-line text-[12px] text-text-secondary"
          >
            {content.bankProofNote}
          </p>
          <PreviewInput
            label={content.bankNoteLabel}
            field="bankNoteLabel"
            placeholder={content.bankNotePlaceholder}
            placeholderField="bankNotePlaceholder"
          />
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex h-10 items-center rounded-lg bg-royal_purple px-4 text-[13px] font-semibold text-white">
              <span data-bg-field="bankSubmitLabel">{content.bankSubmitLabel}</span>
            </span>
            <span className="inline-flex h-10 items-center rounded-lg border border-border-subtle px-4 text-[13px] font-semibold text-royal_purple">
              <span data-bg-field="verifyButton">{content.verifyButton}</span>
            </span>
            <span className="text-[12px] text-text-secondary">
              <span data-bg-field="verifyChecking">{content.verifyChecking}</span>
              {' · '}
              <span data-bg-field="verifyConfirmedMessage">
                {content.verifyConfirmedMessage}
              </span>
              {' · '}
              <span data-bg-field="verifyPendingMessage">{content.verifyPendingMessage}</span>
            </span>
          </div>
        </Card>
      </div>

      <div>
        <PreviewNote>Order status messages</PreviewNote>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <StatusBlock
            icon={<CheckCircle2 className="h-4.5 w-4.5" />}
            title={content.paidTitle}
            titleField="paidTitle"
            body={content.paidBody}
            bodyField="paidBody"
          />
          <StatusBlock
            icon={<Clock className="h-4.5 w-4.5" />}
            title={content.failedTitle}
            titleField="failedTitle"
            body={content.failedBody}
            bodyField="failedBody"
          />
          <StatusBlock
            icon={<Landmark className="h-4.5 w-4.5" />}
            title={content.bankTransferReceivedTitle}
            titleField="bankTransferReceivedTitle"
            body={content.bankTransferReceivedBody}
            bodyField="bankTransferReceivedBody"
          />
          <StatusBlock
            icon={<Clock className="h-4.5 w-4.5" />}
            title={content.gatewayPendingTitle}
            titleField="gatewayPendingTitle"
            body={content.gatewayPendingBody}
            bodyField="gatewayPendingBody"
          />
          <StatusBlock
            icon={<Truck className="h-4.5 w-4.5" />}
            title={content.payOnDeliveryTitle}
            titleField="payOnDeliveryTitle"
            body={content.payOnDeliveryBody}
            bodyField="payOnDeliveryBody"
            button={content.payOnDeliveryWhatsappLabel}
            buttonField="payOnDeliveryWhatsappLabel"
          />
          <StatusBlock
            icon={<ShieldCheck className="h-4.5 w-4.5" />}
            title={content.paymentVerificationTitle}
            titleField="paymentVerificationTitle"
            body={content.paymentVerificationBody}
            bodyField="paymentVerificationBody"
          />
          <StatusBlock
            icon={<Landmark className="h-4.5 w-4.5" />}
            title={content.bankTransferDetailsTitle}
            titleField="bankTransferDetailsTitle"
            body={content.bankTransferFallbackBody}
            bodyField="bankTransferFallbackBody"
          />
          <StatusBlock
            icon={<Package className="h-4.5 w-4.5" />}
            title={content.bankReceivedTitle}
            titleField="bankReceivedTitle"
            body={content.bankReceivedBody}
            bodyField="bankReceivedBody"
          />
          <StatusBlock
            icon={<ShieldCheck className="h-4.5 w-4.5" />}
            title={content.accessTitle}
            titleField="accessTitle"
            body={content.accessBody}
            bodyField="accessBody"
            button={content.accessTrackLabel}
            buttonField="accessTrackLabel"
          />
        </div>
      </div>

      <div>
        <PreviewNote>Order confirmation page sections</PreviewNote>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Card>
            <h3
              data-bg-field="progressTitle"
              className="font-display text-[16px] font-bold text-text-primary"
            >
              {content.progressTitle}
            </h3>
            <p
              data-bg-field="progressEmpty"
              className="mt-1 text-[13px] text-text-secondary"
            >
              {content.progressEmpty}
            </p>
          </Card>
          <Card>
            <h3
              data-bg-field="deliveryTitle"
              className="font-display text-[16px] font-bold text-text-primary"
            >
              {content.deliveryTitle}
            </h3>
            <p className="mt-1 text-[13px] text-text-secondary">
              <span data-bg-field="payOnDeliveryAmountLabel">
                {content.payOnDeliveryAmountLabel}
              </span>
            </p>
          </Card>
          <Card>
            <h3
              data-bg-field="summaryTitle"
              className="font-display text-[16px] font-bold text-text-primary"
            >
              {content.summaryTitle}
            </h3>
            <p className="mt-1 text-[13px] text-text-secondary">
              <span data-bg-field="accessContactLabel">{content.accessContactLabel}</span>
            </p>
          </Card>
          <Card>
            <h3
              data-bg-field="helpTitle"
              className="font-display text-[16px] font-bold text-text-primary"
            >
              {content.helpTitle}
            </h3>
            <p
              data-bg-field="helpBody"
              className="mt-1 whitespace-pre-line text-[13px] text-text-secondary"
            >
              {content.helpBody}
            </p>
            <div className="mt-2 flex flex-wrap gap-2 text-[12px] font-semibold text-royal_purple">
              <span data-bg-field="helpWhatsappLabel">{content.helpWhatsappLabel}</span>
              <span data-bg-field="helpTrackLabel">{content.helpTrackLabel}</span>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Settings preview                                                           */
/* -------------------------------------------------------------------------- */

function SettingsRow({
  icon,
  label,
  field,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  field: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-border-subtle bg-ink-50/40 p-3">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-royal_purple shadow-sm">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
          {label}
        </p>
        <p
          data-bg-field={field}
          className="mt-0.5 whitespace-pre-line break-words text-[13px] font-medium text-text-primary"
        >
          {value}
        </p>
      </div>
    </div>
  );
}

export function SettingsPreview({ settings }: { settings: SiteSettings }) {
  const enabledPayments = [
    settings.paystack_enabled !== false && 'Card / Debit Card (Paystack)',
    settings.flutterwave_enabled !== false && 'Flutterwave',
    settings.bank_transfer_enabled !== false && 'Bank transfer',
    settings.pay_on_delivery_enabled !== false && 'Pay on delivery',
  ].filter(Boolean) as string[];

  return (
    <div className="mx-auto max-w-container space-y-8 px-5 py-10 sm:px-6 lg:px-10">
      <div>
        <PreviewNote>Brand identity &amp; storefront defaults</PreviewNote>
        <div className="overflow-hidden rounded-3xl border border-border-subtle bg-white shadow-[0_20px_50px_-32px_rgba(31,27,36,0.45)]">
          {settings.announcement_bar_active && (
            <div
              className="px-5 py-2 text-center text-[12px] font-semibold text-white"
              style={{ backgroundColor: settings.announcement_bar_color || '#5B2E91' }}
            >
              <span data-bg-field="announcement_bar_text">{settings.announcement_bar_text}</span>
              {settings.announcement_bar_link && (
                <span className="ml-2 text-white/70">
                  · <span data-bg-field="announcement_bar_link">{settings.announcement_bar_link}</span>
                </span>
              )}
            </div>
          )}
          <div className="grid gap-8 p-6 lg:grid-cols-12 lg:p-8">
            <div className="space-y-4 lg:col-span-5">
              <div className="flex items-center gap-3">
                <span className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-royal_purple font-display text-[22px] font-extrabold text-white">
                  {settings.logo_url ? (
                    <Image
                      src={settings.logo_url}
                      alt={settings.site_name}
                      fill
                      unoptimized
                      sizes="56px"
                      className="object-contain bg-white p-1"
                    />
                  ) : (
                    (settings.site_name || 'B').slice(0, 1)
                  )}
                </span>
                <div className="min-w-0">
                  <h1
                    data-bg-field="site_name"
                    className="font-display text-[24px] font-extrabold leading-tight tracking-tight text-text-primary"
                  >
                    {settings.site_name}
                  </h1>
                  <p
                    data-bg-field="tagline"
                    className="mt-0.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-royal_purple"
                  >
                    {settings.tagline}
                  </p>
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <SettingsRow
                  icon={<Phone className="h-4 w-4" />}
                  label="Business phone"
                  field="contact_phone"
                  value={settings.contact_phone || 'Not set'}
                />
                <SettingsRow
                  icon={<Mail className="h-4 w-4" />}
                  label="Contact email"
                  field="contact_email"
                  value={settings.contact_email || 'Not set'}
                />
                <SettingsRow
                  icon={<MessageCircle className="h-4 w-4" />}
                  label="WhatsApp number"
                  field="whatsapp_number"
                  value={settings.whatsapp_number || 'Not set'}
                />
                <SettingsRow
                  icon={<Clock className="h-4 w-4" />}
                  label="Business hours"
                  field="business_hours"
                  value={settings.business_hours || 'Not set'}
                />
                <SettingsRow
                  icon={<MapPin className="h-4 w-4" />}
                  label="Business address"
                  field="business_address"
                  value={settings.business_address || 'Not set'}
                />
                <SettingsRow
                  icon={<MessageCircle className="h-4 w-4" />}
                  label="WhatsApp enquiry template"
                  field="whatsapp_enquiry_template"
                  value={settings.whatsapp_enquiry_template}
                />
              </div>
            </div>

            <div className="space-y-4 lg:col-span-7">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-border-subtle bg-white p-4">
                  <h2 className="mb-3 font-display text-[14px] font-bold text-text-primary">
                    Currency &amp; tax
                  </h2>
                  <div className="space-y-2 text-[13px]">
                    <p className="flex items-center justify-between gap-2">
                      <span className="text-text-secondary">Currency</span>
                      <span className="font-semibold text-text-primary">
                        <span data-bg-field="currency_symbol">
                          {settings.currency_symbol}
                        </span>{' '}
                        <span data-bg-field="currency_code">{settings.currency_code}</span>
                      </span>
                    </p>
                    <p className="flex items-center justify-between gap-2">
                      <span className="text-text-secondary">Tax rate</span>
                      <span className="font-semibold text-text-primary">
                        <span data-bg-field="tax_rate">{settings.tax_rate}</span>%
                      </span>
                    </p>
                    <p className="flex items-center justify-between gap-2">
                      <span className="text-text-secondary">Prices include tax</span>
                      <span
                        data-bg-field="tax_inclusive"
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          settings.tax_inclusive
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-ink-50 text-text-secondary'
                        }`}
                      >
                        {settings.tax_inclusive ? 'Yes' : 'No'}
                      </span>
                    </p>
                  </div>
                </div>
                <div className="rounded-xl border border-border-subtle bg-white p-4">
                  <h2 className="mb-3 font-display text-[14px] font-bold text-text-primary">
                    Announcement bar
                  </h2>
                  <div className="space-y-2 text-[13px]">
                    <p className="flex items-center justify-between gap-2">
                      <span className="text-text-secondary">Shown</span>
                      <span
                        data-bg-field="announcement_bar_active"
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          settings.announcement_bar_active
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-ink-50 text-text-secondary'
                        }`}
                      >
                        {settings.announcement_bar_active ? 'Visible' : 'Hidden'}
                      </span>
                    </p>
                    <p className="flex items-center justify-between gap-2">
                      <span className="text-text-secondary">Colour</span>
                      <span className="flex items-center gap-2 font-semibold text-text-primary">
                        <span
                          className="inline-block h-4 w-4 rounded border border-border-subtle"
                          style={{ backgroundColor: settings.announcement_bar_color || '#5B2E91' }}
                        />
                        <span data-bg-field="announcement_bar_color">
                          {settings.announcement_bar_color || '#5B2E91'}
                        </span>
                      </span>
                    </p>
                    <p className="text-[12px] leading-relaxed text-text-secondary">
                      <span data-bg-field="announcement_bar_text">
                        {settings.announcement_bar_text}
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border-subtle bg-white p-4">
                <h2 className="mb-3 font-display text-[14px] font-bold text-text-primary">
                  Payment methods
                </h2>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ['paystack_enabled', 'Card / Debit Card (Paystack)', settings.paystack_enabled !== false],
                      ['flutterwave_enabled', 'Flutterwave', settings.flutterwave_enabled !== false],
                      ['bank_transfer_enabled', 'Bank transfer', settings.bank_transfer_enabled !== false],
                      ['pay_on_delivery_enabled', 'Pay on delivery', settings.pay_on_delivery_enabled !== false],
                    ] as Array<[string, string, boolean]>
                  ).map(([field, label, enabled]) => (
                    <span
                      key={field}
                      data-bg-field={field}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[12px] font-semibold ${
                        enabled
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-border-subtle bg-ink-50 text-text-secondary line-through'
                      }`}
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      {label}: {enabled ? 'On' : 'Off'}
                    </span>
                  ))}
                </div>
                <p
                  data-bg-field="pay_on_delivery_note"
                  className="mt-3 whitespace-pre-line rounded-lg bg-ink-50/60 p-3 text-[12.5px] leading-relaxed text-text-secondary"
                >
                  {settings.pay_on_delivery_note || 'No pay-on-delivery note set.'}
                </p>
                {enabledPayments.length === 0 && (
                  <p className="mt-2 text-[12px] font-medium text-destructive">
                    All payment methods are turned off.
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-border-subtle bg-white p-4">
                <h2 className="mb-3 flex items-center gap-2 font-display text-[14px] font-bold text-text-primary">
                  <Landmark className="h-4 w-4 text-royal_purple" /> Bank transfer details
                </h2>
                <div className="grid gap-2 text-[13px] sm:grid-cols-3">
                  <div className="rounded-lg bg-ink-50/60 p-2.5">
                    <p className="text-[10.5px] uppercase tracking-[0.08em] text-text-secondary">
                      Bank
                    </p>
                    <p data-bg-field="bank_name" className="mt-0.5 font-semibold text-text-primary">
                      {settings.bank_name || 'Not set'}
                    </p>
                  </div>
                  <div className="rounded-lg bg-ink-50/60 p-2.5">
                    <p className="text-[10.5px] uppercase tracking-[0.08em] text-text-secondary">
                      Account name
                    </p>
                    <p
                      data-bg-field="bank_account_name"
                      className="mt-0.5 font-semibold text-text-primary"
                    >
                      {settings.bank_account_name || 'Not set'}
                    </p>
                  </div>
                  <div className="rounded-lg bg-ink-50/60 p-2.5">
                    <p className="text-[10.5px] uppercase tracking-[0.08em] text-text-secondary">
                      Account number
                    </p>
                    <p
                      data-bg-field="bank_account_number"
                      className="mt-0.5 font-semibold text-text-primary"
                    >
                      {settings.bank_account_number || 'Not set'}
                    </p>
                  </div>
                </div>
                <p
                  data-bg-field="bank_transfer_instructions"
                  className="mt-2 whitespace-pre-line rounded-lg bg-ink-50/60 p-3 text-[12.5px] leading-relaxed text-text-secondary"
                >
                  {settings.bank_transfer_instructions || 'No transfer instructions set.'}
                </p>
              </div>

              <div className="rounded-xl border border-border-subtle bg-white p-4">
                <h2 className="mb-3 flex items-center gap-2 font-display text-[14px] font-bold text-text-primary">
                  <Globe className="h-4 w-4 text-royal_purple" /> Social &amp; brand assets
                </h2>
                <div className="grid gap-2 text-[12.5px] sm:grid-cols-2">
                  {(
                    [
                      ['social_instagram', 'Instagram', settings.social_instagram],
                      ['social_facebook', 'Facebook', settings.social_facebook],
                      ['social_twitter', 'X / Twitter', settings.social_twitter],
                      ['social_tiktok', 'TikTok', settings.social_tiktok],
                      ['social_youtube', 'YouTube', settings.social_youtube],
                      ['logo_url', 'Logo', settings.logo_url],
                      ['logo_inverted_url', 'Inverted logo', settings.logo_inverted_url],
                      ['favicon_url', 'Favicon', settings.favicon_url],
                    ] as Array<[string, string, string | null | undefined]>
                  ).map(([field, label, value]) => (
                    <div
                      key={field}
                      className="flex items-center justify-between gap-2 rounded-lg bg-ink-50/60 px-2.5 py-2"
                    >
                      <span className="shrink-0 font-semibold text-text-primary">{label}</span>
                      <span
                        data-bg-field={field}
                        className="truncate text-right text-text-secondary"
                      >
                        {value || 'Not set'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div>
        <PreviewNote>Other storefront content</PreviewNote>
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <Building2 className="mb-2 h-5 w-5 text-royal_purple" />
            <p className="text-[13px] leading-relaxed text-text-secondary">
              Editing site settings updates the header, footer, checkout, contact page and WhatsApp
              links across the storefront. Use the page switcher to edit page-specific copy.
            </p>
          </Card>
          <Card>
            <Phone className="mb-2 h-5 w-5 text-royal_purple" />
            <p className="text-[13px] leading-relaxed text-text-secondary">
              Phone and email are required and validated before autosave publishes them live.
            </p>
          </Card>
          <Card>
            <ShieldCheck className="mb-2 h-5 w-5 text-royal_purple" />
            <p className="text-[13px] leading-relaxed text-text-secondary">
              Bank details and payment toggles update the options customers see at checkout.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Minimal contact preview wrapper (uses real ContactClient elsewhere)        */
/* -------------------------------------------------------------------------- */

export function ContactFallbackNote({ content }: { content: ContactContent }) {
  return (
    <span className="sr-only">{content.messagePlaceholder}</span>
  );
}
