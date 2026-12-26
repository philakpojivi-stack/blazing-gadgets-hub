'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { VisualHomepageBuilder } from '@/components/admin/visual-builder/VisualHomepageBuilder';
import {
  SitePageBuilder,
  type SiteBuilderGlobals,
  type SiteBuilderPreviewData,
} from '@/components/admin/visual-builder/SitePageBuilder';
import type { SiteContent } from '@/components/admin/visual-builder/SiteFields';
import {
  getSitePage,
  SITE_PAGE_DEFAULTS,
  type SiteContentSlug,
  type SitePageId,
} from '@/lib/site-builder';
import type { HomepageData } from '@/lib/homepage-data';
import type { HomepageAdminEntities } from '@/lib/homepage-builder';
import type {
  FooterContent,
  HomepageContent,
  NavigationContent,
} from '@/lib/storefront-content';
import type { SiteSettings } from '@/types';

export interface SiteBuilderInitialContents {
  shop: SiteContent;
  product: SiteContent;
  cart: SiteContent;
  checkout: SiteContent;
  order: SiteContent;
  about: SiteContent;
  faq: SiteContent;
  contact: SiteContent;
  policies: SiteContent;
  navigation: SiteContent;
  footer: SiteContent;
}

interface SiteBuilderShellProps {
  initialHomeData: HomepageData;
  initialEntities: HomepageAdminEntities;
  initialContents: SiteBuilderInitialContents;
  initialSettings: SiteSettings;
  preview: SiteBuilderPreviewData;
  initialPage: SitePageId;
}

export function SiteBuilderShell({
  initialHomeData,
  initialEntities,
  initialContents,
  initialSettings,
  preview,
  initialPage,
}: SiteBuilderShellProps) {
  const [activePage, setActivePage] = useState<SitePageId>(initialPage);
  const [homeContent, setHomeContent] = useState<HomepageContent>(initialHomeData.content);
  const [contents, setContents] = useState<SiteBuilderInitialContents>(initialContents);
  const [settings, setSettings] = useState<SiteSettings>(initialSettings);

  const handlePageChange = useCallback((next: SitePageId) => {
    setActivePage(next);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (next === 'home') url.searchParams.delete('page');
      else url.searchParams.set('page', next);
      window.history.replaceState(null, '', url.toString());
    }
  }, []);

  const handleHomeContentChange = useCallback((content: HomepageContent) => {
    setHomeContent((prev) => (prev === content ? prev : content));
  }, []);

  const handleContentChange = useCallback((slug: SiteContentSlug, content: SiteContent) => {
    setContents((prev) => {
      if (prev[slug] === content) return prev;
      return { ...prev, [slug]: content };
    });
  }, []);

  const handleGlobalsChange = useCallback((patch: Partial<SiteBuilderGlobals>) => {
    if (patch.settings) {
      const next = patch.settings;
      setSettings((prev) => (prev === next ? prev : next));
    }
    if (patch.navigation) {
      const next = patch.navigation as unknown as SiteContent;
      setContents((prev) =>
        prev.navigation === next ? prev : { ...prev, navigation: next }
      );
    }
    if (patch.footer) {
      const next = patch.footer as unknown as SiteContent;
      setContents((prev) => (prev.footer === next ? prev : { ...prev, footer: next }));
    }
  }, []);

  const homeDataWithLatestContent = useMemo<HomepageData>(
    () => ({ ...initialHomeData, content: homeContent }),
    [homeContent, initialHomeData]
  );

  const globals = useMemo<SiteBuilderGlobals>(
    () => ({
      settings,
      navigation:
        (contents.navigation as unknown as NavigationContent) ??
        (SITE_PAGE_DEFAULTS.navigation as NavigationContent),
      footer:
        (contents.footer as unknown as FooterContent) ??
        (SITE_PAGE_DEFAULTS.footer as FooterContent),
    }),
    [contents.footer, contents.navigation, settings]
  );

  if (activePage === 'home') {
    return (
      <VisualHomepageBuilder
        initialData={homeDataWithLatestContent}
        initialEntities={initialEntities}
        activePage={activePage}
        onPageChange={handlePageChange}
        onContentChange={handleHomeContentChange}
      />
    );
  }

  const page = getSitePage(activePage);
  const slug = page.contentSlug;
  const initialContent = (
    slug && slug !== 'home' ? contents[slug] : settings
  ) as SiteContent;

  return (
    <SitePageBuilder
      key={page.id}
      page={page}
      initialContent={initialContent}
      globals={globals}
      preview={preview}
      activePage={activePage}
      onPageChange={handlePageChange}
      onContentChange={handleContentChange}
      onGlobalsChange={handleGlobalsChange}
    />
  );
}
