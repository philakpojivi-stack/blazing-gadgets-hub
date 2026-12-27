import React from 'react';
import {
  getCategories,
  getPageContent,
  getSiteSettings,
} from '@/lib/data';
import {
  DEFAULT_FOOTER_CONTENT,
  DEFAULT_NAVIGATION_CONTENT,
  type FooterContent,
  type NavigationContent,
} from '@/lib/storefront-content';
import { Header } from '@/components/storefront/Header';
import { Footer } from '@/components/storefront/Footer';
import { WhatsAppButton } from '@/components/storefront/WhatsAppButton';

export const revalidate = 0;

export default async function StorefrontLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [settings, navigation, footer, categories] = await Promise.all([
    getSiteSettings(),
    getPageContent<NavigationContent>('navigation', DEFAULT_NAVIGATION_CONTENT),
    getPageContent<FooterContent>('footer', DEFAULT_FOOTER_CONTENT),
    getCategories(),
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-background-primary">
      <Header
        settings={settings}
        navLinks={navigation.links}
        primaryLinks={navigation.primaryLinks}
        navUi={navigation.ui}
        categories={categories}
      />
      <main className="flex-1">{children}</main>
      <Footer settings={settings} categories={categories} content={footer} />
      <WhatsAppButton settings={settings} />
    </div>
  );
}
