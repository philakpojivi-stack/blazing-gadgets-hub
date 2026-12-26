'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ExternalLink, PanelsTopLeft, Settings } from 'lucide-react';
import { HomepageEditor } from '@/components/admin/HomepageEditor';
import { PagesEditor } from '@/components/admin/PagesEditor';
import { NavigationEditor } from '@/components/admin/NavigationEditor';
import { FooterEditor } from '@/components/admin/FooterEditor';
import { StorePagesEditor } from '@/components/admin/StorePagesEditor';

const TABS = [
  { key: 'homepage', label: 'Homepage' },
  { key: 'shop', label: 'Shop, Cart & Checkout' },
  { key: 'pages', label: 'About, FAQ, Contact & Policies' },
  { key: 'navigation', label: 'Header' },
  { key: 'footer', label: 'Footer' },
] as const;

type TabKey = (typeof TABS)[number]['key'];

export default function AdminStorefrontPage() {
  const [tab, setTab] = useState<TabKey>('homepage');

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="font-display text-[30px] sm:text-[34px] font-extrabold tracking-tight text-text-primary">
            Storefront Editor
          </h1>
          <p className="text-[14px] text-text-secondary">
            Edit the copy, headings, links and section content shown to customers across the
            homepage, shop, product, cart, checkout, order and informational pages.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/visual-builder"
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-royal_purple text-white text-[13px] font-semibold hover:bg-royal_purple-hover shadow-sm"
          >
            <PanelsTopLeft className="w-4 h-4" />
            Open Visual Builder
          </Link>
          <Link
            href="/"
            target="_blank"
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg border border-border-subtle bg-white text-[13px] font-medium text-text-primary hover:border-royal_purple"
          >
            <ExternalLink className="w-4 h-4" />
            View Storefront
          </Link>
          <Link
            href="/admin/settings"
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg border border-border-subtle bg-white text-[13px] font-medium text-text-primary hover:border-royal_purple"
          >
            <Settings className="w-4 h-4" />
            Brand &amp; Settings
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-1 bg-white border border-border-subtle rounded-lg p-1 w-fit">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`px-4 py-2 rounded-md text-[13px] font-medium transition-colors cursor-pointer ${
              tab === item.key
                ? 'bg-royal_purple text-white'
                : 'text-text-secondary hover:text-text-primary hover:bg-royal_purple-soft'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'homepage' && <HomepageEditor />}
      {tab === 'shop' && <StorePagesEditor />}
      {tab === 'pages' && <PagesEditor />}
      {tab === 'navigation' && <NavigationEditor />}
      {tab === 'footer' && <FooterEditor />}

      <div className="bg-white rounded-xl border border-border-subtle shadow-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-[18px] font-bold text-text-primary">
            Looking for products, categories, or branding?
          </h2>
          <p className="text-[13px] text-text-secondary">
            Manage catalog items, category images, logo, contact details and bank transfer details
            from their dedicated pages.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/admin/products" className="text-[13px] font-medium text-royal_purple hover:underline">
            Products
          </Link>
          <Link href="/admin/categories" className="text-[13px] font-medium text-royal_purple hover:underline">
            Categories
          </Link>
          <Link href="/admin/settings" className="text-[13px] font-medium text-royal_purple hover:underline">
            Brand &amp; Settings
          </Link>
        </div>
      </div>
    </div>
  );
}
