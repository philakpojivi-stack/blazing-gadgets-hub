'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Layers,
  Loader2,
  PanelRight,
  Redo2,
  Save,
  Undo2,
} from 'lucide-react';
import { AutoSaveStatus } from '@/components/admin/AutoSaveStatus';
import { BuilderPageSwitcher } from '@/components/admin/visual-builder/BuilderPageSwitcher';
import { SitePageInspector } from '@/components/admin/visual-builder/SitePageInspector';
import {
  AboutPreview,
  CategoriesPreview,
  NavigationPreview,
  OrderPreview,
  PoliciesPreview,
  SettingsPreview,
} from '@/components/admin/visual-builder/SitePreviews';
import type { SiteContent, SiteUpdateFn } from '@/components/admin/visual-builder/SiteFields';
import { Header } from '@/components/storefront/Header';
import { Footer } from '@/components/storefront/Footer';
import { PlpClient } from '@/components/storefront/PlpClient';
import { PdpClient } from '@/components/storefront/PdpClient';
import { CartClient } from '@/components/storefront/CartClient';
import { CheckoutClient, type PaymentOptions } from '@/components/storefront/CheckoutClient';
import { FaqClient } from '@/components/storefront/FaqClient';
import { ContactClient } from '@/components/storefront/ContactClient';
import { StorefrontBuilderContext } from '@/components/storefront/StorefrontBuilderContext';
import { useAutoSave } from '@/hooks/useAutoSave';
import { useToast } from '@/context/ToastContext';
import { readDraft } from '@/lib/admin-drafts';
import { saveStorefrontContent } from '@/lib/storefront-admin';
import { saveSiteSettings } from '@/lib/admin-settings-client';
import { validateSiteSettings } from '@/lib/admin-settings';
import {
  describeSiteField,
  type SitePageDef,
  type SitePageId,
  type SiteContentSlug,
} from '@/lib/site-builder';
import type {
  AboutContent,
  CartContent,
  CheckoutContent,
  ContactContent,
  FaqContent,
  FooterContent,
  NavigationContent,
  OrderContent,
  PoliciesContent,
  PolicySlug,
  ProductContent,
  ShopContent,
} from '@/lib/storefront-content';
import type {
  CartItem,
  Category,
  Product,
  Review,
  ShippingMethod,
  SiteSettings,
} from '@/types';

export interface SiteBuilderGlobals {
  settings: SiteSettings;
  navigation: NavigationContent;
  footer: FooterContent;
}

export interface SiteBuilderPreviewData {
  categories: Category[];
  categoryProductCounts: Record<string, number>;
  products: Product[];
  totalProducts: number;
  brands: string[];
  sampleProduct: Product | null;
  sampleReviews: Review[];
  relatedProducts: Product[];
  shippingMethods: ShippingMethod[];
  paymentOptions: PaymentOptions;
  cartPreviewItems: CartItem[];
}

interface SitePageBuilderProps {
  page: SitePageDef;
  initialContent: SiteContent;
  globals: SiteBuilderGlobals;
  preview: SiteBuilderPreviewData;
  activePage: SitePageId;
  onPageChange: (page: SitePageId) => void;
  onContentChange: (pageId: SiteContentSlug, content: SiteContent) => void;
  onGlobalsChange: (patch: Partial<SiteBuilderGlobals>) => void;
}

interface HistoryState {
  past: SiteContent[];
  present: SiteContent;
  future: SiteContent[];
}

function useSiteContentHistory(initial: SiteContent) {
  const [state, setState] = useState<HistoryState>({
    past: [],
    present: initial,
    future: [],
  });
  const lastCoalesceRef = useRef<{ key: string; at: number } | null>(null);

  const update: SiteUpdateFn = useCallback((mutator, coalesceKey) => {
    const now = Date.now();
    const last = lastCoalesceRef.current;
    const coalesce =
      Boolean(coalesceKey) &&
      last !== null &&
      last.key === coalesceKey &&
      now - last.at < 1000;
    lastCoalesceRef.current = coalesceKey ? { key: coalesceKey, at: now } : null;
    setState((current) => {
      const next = mutator(current.present);
      if (next === current.present) return current;
      if (coalesce) {
        return { past: current.past, present: next, future: [] };
      }
      return {
        past: [...current.past.slice(-49), current.present],
        present: next,
        future: [],
      };
    });
  }, []);

  const undo = useCallback(() => {
    lastCoalesceRef.current = null;
    setState((current) => {
      if (current.past.length === 0) return current;
      const previous = current.past[current.past.length - 1];
      return {
        past: current.past.slice(0, -1),
        present: previous,
        future: [current.present, ...current.future].slice(0, 50),
      };
    });
  }, []);

  const redo = useCallback(() => {
    lastCoalesceRef.current = null;
    setState((current) => {
      if (current.future.length === 0) return current;
      const next = current.future[0];
      return {
        past: [...current.past.slice(-49), current.present],
        present: next,
        future: current.future.slice(1),
      };
    });
  }, []);

  const reset = useCallback((value: SiteContent) => {
    lastCoalesceRef.current = null;
    setState({ past: [], present: value, future: [] });
  }, []);

  return {
    content: state.present,
    update,
    undo,
    redo,
    reset,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
  };
}

const POLICY_SLUGS: PolicySlug[] = ['shipping', 'returns', 'warranty', 'privacy', 'terms'];
const POLICY_TAB_LABELS: Record<PolicySlug, string> = {
  shipping: 'Shipping',
  returns: 'Returns',
  warranty: 'Warranty',
  privacy: 'Privacy',
  terms: 'Terms',
};

export function SitePageBuilder({
  page,
  initialContent,
  globals,
  preview,
  activePage,
  onPageChange,
  onContentChange,
  onGlobalsChange,
}: SitePageBuilderProps) {
  const { showToast } = useToast();
  const {
    content,
    update: updateContent,
    undo,
    redo,
    reset: resetContent,
    canUndo,
    canRedo,
  } = useSiteContentHistory(initialContent);

  const [selectedField, setSelectedField] = useState<string | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [hydrated, setHydrated] = useState(false);
  const [restoredDraft, setRestoredDraft] = useState(false);
  const [manualSaving, setManualSaving] = useState(false);
  const [shopView, setShopView] = useState<'listing' | 'categories'>('listing');
  const [checkoutStep, setCheckoutStep] = useState<'1' | '2'>('1');
  const [policySlug, setPolicySlug] = useState<PolicySlug>('shipping');

  const canvasRef = useRef<HTMLDivElement>(null);

  // Restore any local draft (from this builder or the matching classic editor).
  useEffect(() => {
    const draft = readDraft<unknown>(page.draftKey);
    if (draft) {
      const normalized = page.normalize(draft) as SiteContent;
      resetContent(normalized);
      setRestoredDraft(true);
    }
    setHydrated(true);
  }, [page.draftKey, page.normalize, resetContent]);

  const slug = page.contentSlug;

  const auto = useAutoSave<SiteContent>({
    storageKey: page.draftKey,
    value: content,
    enabled: hydrated,
    save: async (value) => {
      if (page.id === 'settings') {
        await saveSiteSettings(value as Partial<SiteSettings>);
      } else if (slug) {
        await saveStorefrontContent(slug, page.saveTitle || page.label, value);
      }
    },
    validate:
      page.id === 'settings'
        ? (value) => validateSiteSettings(value as Partial<SiteSettings>)
        : undefined,
  });

  useEffect(() => {
    if (auto.status === 'saved') setRestoredDraft(false);
  }, [auto.status]);

  // Keep the shared site-builder state in sync so switching pages and back
  // (or previewing global sections on other pages) never loses edits.
  useEffect(() => {
    if (slug && slug !== 'home' && page.id !== 'settings') {
      onContentChange(slug, content);
    }
    if (page.id === 'settings') {
      onGlobalsChange({ settings: content as unknown as SiteSettings });
    } else if (page.id === 'navigation') {
      onGlobalsChange({ navigation: content as unknown as NavigationContent });
    } else if (page.id === 'footer') {
      onGlobalsChange({ footer: content as unknown as FooterContent });
    }
  }, [content, onContentChange, onGlobalsChange, page.id, slug]);

  /* ---------------------------------------------------------------------- */
  /* Selection & canvas interactions                                        */
  /* ---------------------------------------------------------------------- */

  const selectField = useCallback((path: string) => {
    setSelectedField(path);
    setInspectorOpen(true);
  }, []);

  const handleCanvasClickCapture = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-bg-allow-click]')) return;
      event.preventDefault();
      event.stopPropagation();

      const fieldEl = target.closest<HTMLElement>('[data-bg-field]');
      if (fieldEl && !fieldEl.closest('[data-bg-ignore]')) {
        const path = fieldEl.getAttribute('data-bg-field');
        if (path && describeSiteField(page.schema, path)) {
          selectField(path);
          return;
        }
      }
      // Clicking blank canvas clears the field selection.
      if (!fieldEl) setSelectedField(null);
    },
    [page.schema, selectField]
  );

  const handleCanvasKeyDownCapture = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-bg-allow-click]')) return;
      if (target?.closest('a, button, input, select, textarea, [role="button"]')) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    []
  );

  // Mirror the selected field onto live DOM nodes for the outline highlight.
  useEffect(() => {
    const root = canvasRef.current;
    if (!root) return;
    root
      .querySelectorAll<HTMLElement>('[data-bg-field]')
      .forEach((el) => el.removeAttribute('data-bg-active'));
    if (!selectedField) return;
    const escaped = selectedField.replace(/["\\]/g, '\\$&');
    root
      .querySelectorAll<HTMLElement>(`[data-bg-field="${escaped}"]`)
      .forEach((el) => {
        if (!el.closest('[data-bg-ignore]')) {
          el.setAttribute('data-bg-active', 'true');
        }
      });
  }, [selectedField, content]);

  /* ---------------------------------------------------------------------- */
  /* Save & shortcuts                                                       */
  /* ---------------------------------------------------------------------- */

  const handleManualSave = useCallback(async () => {
    if (manualSaving) return;
    setManualSaving(true);
    try {
      const ok = await auto.saveNow();
      if (ok) {
        showToast(`${page.label} saved and published to the live store`, 'success');
      } else {
        showToast(
          auto.error || `Could not save ${page.label}. Check the save status.`,
          'error'
        );
      }
    } finally {
      setManualSaving(false);
    }
  }, [auto, manualSaving, page.label, showToast]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.ctrlKey || event.metaKey;
      if (!mod) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const typing =
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        target?.isContentEditable;
      if (event.key.toLowerCase() === 's') {
        event.preventDefault();
        void handleManualSave();
        return;
      }
      if (typing) return;
      if (event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
      } else if (event.key.toLowerCase() === 'y') {
        event.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleManualSave, redo, undo]);

  /* ---------------------------------------------------------------------- */
  /* Preview data                                                           */
  /* ---------------------------------------------------------------------- */

  const effectiveSettings =
    page.id === 'settings' ? (content as unknown as SiteSettings) : globals.settings;
  const effectiveNavigation =
    page.id === 'navigation'
      ? (content as unknown as NavigationContent)
      : globals.navigation;
  const effectiveFooter =
    page.id === 'footer' ? (content as unknown as FooterContent) : globals.footer;

  const resolvedLivePath = useMemo(() => {
    const productSlug = preview.sampleProduct?.slug || 'sample-product';
    return page.livePath.replace(':slug', productSlug);
  }, [page.livePath, preview.sampleProduct?.slug]);

  const previewNode = useMemo(() => {
    const c = content;
    switch (page.id) {
      case 'shop':
        return shopView === 'categories' ? (
          <CategoriesPreview
            content={c as unknown as ShopContent}
            categories={preview.categories}
            counts={preview.categoryProductCounts}
          />
        ) : (
          <PlpClient
            initialProducts={preview.products}
            total={preview.totalProducts}
            categories={preview.categories}
            brands={preview.brands}
            settings={effectiveSettings}
            initialFilters={{}}
            basePath="/products"
            pageSize={12}
            content={c as unknown as ShopContent}
          />
        );
      case 'product':
        if (!preview.sampleProduct) {
          return (
            <div className="px-5 py-20 text-center text-[14px] text-text-secondary">
              Add an active product to preview the product page template.
            </div>
          );
        }
        return (
          <PdpClient
            product={preview.sampleProduct}
            initialReviews={preview.sampleReviews}
            relatedProducts={preview.relatedProducts}
            settings={effectiveSettings}
            content={c as unknown as ProductContent}
          />
        );
      case 'cart':
        return (
          <CartClient
            settings={{
              currency_symbol: effectiveSettings.currency_symbol,
              currency_code: effectiveSettings.currency_code,
            }}
            content={c as unknown as CartContent}
            previewItems={preview.cartPreviewItems}
          />
        );
      case 'checkout':
        return (
          <CheckoutClient
            key={`checkout-step-${checkoutStep}`}
            shippingMethods={preview.shippingMethods}
            settings={effectiveSettings}
            paymentOptions={{
              paystack: preview.paymentOptions.paystack,
              flutterwave: preview.paymentOptions.flutterwave,
              bank_transfer: true,
              pay_on_delivery: true,
            }}
            content={c as unknown as CheckoutContent}
            previewItems={preview.cartPreviewItems}
            initialStep={checkoutStep === '2' ? 2 : 1}
          />
        );
      case 'order':
        return <OrderPreview content={c as unknown as OrderContent} />;
      case 'about':
        return <AboutPreview content={c as unknown as AboutContent} />;
      case 'faq':
        return <FaqClient content={c as unknown as FaqContent} settings={effectiveSettings} />;
      case 'contact':
        return (
          <ContactClient
            content={c as unknown as ContactContent}
            settings={effectiveSettings}
          />
        );
      case 'policies':
        return (
          <PoliciesPreview
            content={c as unknown as PoliciesContent}
            slug={policySlug}
          />
        );
      case 'navigation':
        return <NavigationPreview content={c as unknown as NavigationContent} />;
      case 'footer':
        return (
          <div className="mx-auto max-w-container px-5 py-14 sm:px-6 lg:px-10">
            <div className="rounded-3xl border border-dashed border-border-subtle bg-white/70 px-6 py-16 text-center">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-royal_purple">
                Footer preview
              </p>
              <h1 className="mt-2 font-display text-[28px] font-extrabold tracking-tight text-text-primary">
                This footer appears on every storefront page
              </h1>
              <p className="mx-auto mt-2 max-w-lg text-[14px] leading-relaxed text-text-secondary">
                Click the footer copy, column headings, links or payment badges below to edit them.
              </p>
            </div>
          </div>
        );
      case 'settings':
        return <SettingsPreview settings={effectiveSettings} />;
      default:
        return null;
    }
  }, [
    checkoutStep,
    content,
    effectiveSettings,
    page.id,
    policySlug,
    preview,
    shopView,
  ]);

  const activeViewBar = useMemo(() => {
    if (page.id === 'shop') {
      return (
        <div className="inline-flex rounded-xl border border-border-subtle bg-white p-1 shadow-sm">
          {(
            [
              ['listing', 'Product listing'],
              ['categories', 'Categories page'],
            ] as Array<['listing' | 'categories', string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setShopView(key)}
              className={`h-8 cursor-pointer rounded-lg px-3 text-[12px] font-semibold transition-colors ${
                shopView === key
                  ? 'bg-royal_purple text-white'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      );
    }
    if (page.id === 'checkout') {
      return (
        <div className="inline-flex rounded-xl border border-border-subtle bg-white p-1 shadow-sm">
          {(
            [
              ['1', 'Delivery step'],
              ['2', 'Payment step'],
            ] as Array<['1' | '2', string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setCheckoutStep(key)}
              className={`h-8 cursor-pointer rounded-lg px-3 text-[12px] font-semibold transition-colors ${
                checkoutStep === key
                  ? 'bg-royal_purple text-white'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      );
    }
    if (page.id === 'policies') {
      return (
        <div className="inline-flex flex-wrap rounded-xl border border-border-subtle bg-white p-1 shadow-sm">
          {POLICY_SLUGS.map((slugKey) => (
            <button
              key={slugKey}
              type="button"
              onClick={() => setPolicySlug(slugKey)}
              className={`h-8 cursor-pointer rounded-lg px-3 text-[12px] font-semibold transition-colors ${
                policySlug === slugKey
                  ? 'bg-royal_purple text-white'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {POLICY_TAB_LABELS[slugKey]}
            </button>
          ))}
        </div>
      );
    }
    return null;
  }, [checkoutStep, page.id, policySlug, shopView]);

  /* ---------------------------------------------------------------------- */
  /* Render                                                                 */
  /* ---------------------------------------------------------------------- */

  return (
    <div className="flex h-screen w-full flex-col bg-[#EEEAF4]">
      {/* Top toolbar */}
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border-subtle bg-white px-3 sm:gap-3 sm:px-4">
        <Link
          href="/admin/storefront"
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[12.5px] font-medium text-text-secondary transition-colors hover:bg-ink-50 hover:text-text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden xl:inline">Storefront editor</span>
        </Link>
        <span className="hidden h-5 w-px bg-border-subtle sm:block" aria-hidden="true" />
        <div className="flex min-w-0 items-center gap-2">
          <span className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-royal_purple text-white sm:flex">
            <Layers className="h-4 w-4" />
          </span>
          <div className="hidden min-w-0 leading-tight 2xl:block">
            <p className="truncate font-display text-[13.5px] font-bold text-text-primary">
              Visual Builder
            </p>
            <p className="flex items-center gap-1.5 text-[10.5px] text-text-secondary">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {page.label} · live preview
            </p>
          </div>
        </div>

        <BuilderPageSwitcher activePage={activePage} onPageChange={onPageChange} />

        <div className="ml-1 flex items-center gap-1">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-ink-50 hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            title="Redo (Ctrl+Shift+Z)"
            aria-label="Redo"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-secondary hover:bg-ink-50 hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <span className="mx-1 h-5 w-px bg-border-subtle" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setInspectorOpen((prev) => !prev)}
            title="Toggle inspector"
            className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-semibold transition-colors ${
              inspectorOpen
                ? 'bg-royal_purple-soft text-royal_purple'
                : 'text-text-secondary hover:bg-ink-50 hover:text-text-primary'
            }`}
          >
            <PanelRight className="h-4 w-4" />
            <span className="hidden md:inline">Inspector</span>
          </button>
        </div>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          {restoredDraft && auto.status !== 'saved' && (
            <span className="hidden items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-800 xl:inline-flex">
              <AlertCircle className="h-3.5 w-3.5" />
              Draft restored
            </span>
          )}
          <div className="hidden lg:block">
            <AutoSaveStatus
              status={auto.status}
              error={auto.error}
              onRetry={() => void handleManualSave()}
            />
          </div>
          <button
            type="button"
            onClick={() => void handleManualSave()}
            disabled={manualSaving}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-royal_purple px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-royal_purple-hover disabled:opacity-60"
          >
            {manualSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : auto.status === 'saved' ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">{manualSaving ? 'Saving…' : 'Save & publish'}</span>
          </button>
          <Link
            href={resolvedLivePath}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border-subtle bg-white px-3 text-[12.5px] font-medium text-text-primary transition-colors hover:border-royal_purple hover:text-royal_purple"
          >
            <ExternalLink className="h-4 w-4" />
            <span className="hidden md:inline">View live</span>
          </Link>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Canvas stage */}
        <div className="relative min-w-0 flex-1">
          <div className="h-full overflow-y-auto overflow-x-hidden p-3 sm:p-5 lg:p-6">
            {activeViewBar && (
              <div className="mx-auto mb-3 flex w-full max-w-[1320px] flex-wrap items-center gap-2">
                {activeViewBar}
                <span className="text-[11.5px] text-text-secondary">
                  Preview only — these tabs are not part of the live page.
                </span>
              </div>
            )}
            <div
              ref={canvasRef}
              onClickCapture={handleCanvasClickCapture}
              onKeyDownCapture={handleCanvasKeyDownCapture}
              onSubmitCapture={(event) => event.preventDefault()}
              className="vb-canvas relative mx-auto w-full max-w-[1320px] overflow-hidden rounded-2xl bg-white shadow-[0_24px_60px_-30px_rgba(31,27,36,0.45)] ring-1 ring-black/5"
            >
              <StorefrontBuilderContext.Provider value={true}>
                <div className="flex min-h-[70vh] flex-col bg-background-primary">
                  <div
                    className="contents"
                    data-bg-ignore={page.id === 'navigation' ? undefined : 'true'}
                  >
                    <Header
                      settings={effectiveSettings}
                      navLinks={effectiveNavigation.links}
                      primaryLinks={effectiveNavigation.primaryLinks}
                      navUi={effectiveNavigation.ui}
                      categories={preview.categories}
                    />
                  </div>
                  <main className="flex-1">{previewNode}</main>
                  <div
                    className="contents"
                    data-bg-ignore={page.id === 'footer' ? undefined : 'true'}
                  >
                    <Footer
                      settings={effectiveSettings}
                      categories={preview.categories}
                      content={effectiveFooter}
                    />
                  </div>
                </div>
              </StorefrontBuilderContext.Provider>
            </div>
          </div>

          {!selectedField && (
            <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-2 rounded-full bg-ink-900/85 px-3.5 py-2 text-[11.5px] font-medium text-white shadow-lg backdrop-blur sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-champagne_gold" />
              Click any highlighted text to edit this page
            </div>
          )}
        </div>

        {/* Inspector */}
        {inspectorOpen && (
          <div className="fixed bottom-0 right-0 top-14 z-40 w-[min(380px,92vw)] border-l border-border-subtle bg-white shadow-2xl md:static md:top-auto md:z-auto md:h-full md:w-[380px] md:shrink-0 md:shadow-none">
            <SitePageInspector
              page={page}
              content={content}
              selectedField={selectedField}
              onUpdate={updateContent}
              livePath={resolvedLivePath}
            />
          </div>
        )}
      </div>
    </div>
  );
}
