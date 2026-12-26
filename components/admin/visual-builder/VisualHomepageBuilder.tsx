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
import { HomeClient } from '@/components/storefront/HomeClient';
import { StorefrontBuilderContext } from '@/components/storefront/StorefrontBuilderContext';
import { AutoSaveStatus } from '@/components/admin/AutoSaveStatus';
import { BuilderInspector } from '@/components/admin/visual-builder/BuilderInspector';
import { BuilderLayers } from '@/components/admin/visual-builder/BuilderLayers';
import { BuilderPageSwitcher } from '@/components/admin/visual-builder/BuilderPageSwitcher';
import { useAutoSave } from '@/hooks/useAutoSave';
import { useToast } from '@/context/ToastContext';
import { readDraft } from '@/lib/admin-drafts';
import {
  normalizeHomepageLayout,
  normalizeHomepageContent,
  HOMEPAGE_SECTION_META,
  type HomepageContent,
  type HomepageSectionId,
  type HomepageSectionSetting,
} from '@/lib/storefront-content';
import {
  activeHeroSlides,
  activeSocialPosts,
  activeTestimonials,
  moveHomepageSection,
  parseBuilderEntity,
  patchHomepageLayout,
  pickLivePromoBanner,
  type HomepageAdminEntities,
} from '@/lib/homepage-builder';
import {
  mutateHomepageEntity,
  saveStorefrontContent,
  type HomepageEntityAction,
  type HomepageEntityTable,
} from '@/lib/storefront-admin';
import type { HomepageData } from '@/lib/homepage-data';
import type { SitePageId } from '@/lib/site-builder';
import type { HeroSlide, PromoBanner, SocialPost, Testimonial } from '@/types';

/** Shared with the classic Homepage editor so drafts survive switching tools. */
const HOME_COPY_DRAFT_KEY = 'bg_draft_v1_storefront_home';

interface VisualHomepageBuilderProps {
  initialData: HomepageData;
  initialEntities: HomepageAdminEntities;
  activePage: SitePageId;
  onPageChange: (page: SitePageId) => void;
  onContentChange?: (content: HomepageContent) => void;
}

interface HistoryState {
  past: HomepageContent[];
  present: HomepageContent;
  future: HomepageContent[];
}

function useContentHistory(initial: HomepageContent) {
  const [state, setState] = useState<HistoryState>({
    past: [],
    present: initial,
    future: [],
  });
  const lastCoalesceRef = useRef<{ key: string; at: number } | null>(null);

  const update = useCallback(
    (mutator: (prev: HomepageContent) => HomepageContent, coalesceKey?: string) => {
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
    },
    []
  );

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

  const reset = useCallback((value: HomepageContent) => {
    lastCoalesceRef.current = null;
    setState({ past: [], present: value, future: [] });
  }, []);

  return {
    past: state.past,
    content: state.present,
    future: state.future,
    update,
    undo,
    redo,
    reset,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
  };
}

function sectionIdFromFieldPath(path: string): HomepageSectionId {
  const head = path.split('.')[0];
  if (head === 'shopLinkLabel') return 'solutions';
  if (head in HOMEPAGE_SECTION_META) return head as HomepageSectionId;
  return 'hero';
}

function sectionIdFromEntity(raw: string): HomepageSectionId {
  const parsed = parseBuilderEntity(raw);
  if (!parsed) return 'hero';
  if (parsed.kind === 'heroSlide') return 'hero';
  if (parsed.kind === 'promo') return 'promo';
  if (parsed.kind === 'testimonial') return 'testimonials';
  return 'social';
}

export function VisualHomepageBuilder({
  initialData,
  initialEntities,
  activePage,
  onPageChange,
  onContentChange,
}: VisualHomepageBuilderProps) {
  const { showToast } = useToast();
  const {
    content,
    update: updateContent,
    undo,
    redo,
    reset: resetContent,
    canUndo,
    canRedo,
  } = useContentHistory(initialData.content);

  useEffect(() => {
    onContentChange?.(content);
  }, [content, onContentChange]);

  const [entities, setEntities] = useState<HomepageAdminEntities>(initialEntities);
  const [selectedSection, setSelectedSection] = useState<HomepageSectionId | null>(null);
  const [selectedField, setSelectedField] = useState<string | null>(null);
  const [selectedEntityRaw, setSelectedEntityRaw] = useState<string | null>(null);
  const [layersOpen, setLayersOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [hydrated, setHydrated] = useState(false);
  const [restoredDraft, setRestoredDraft] = useState(false);
  const [manualSaving, setManualSaving] = useState(false);

  const canvasRef = useRef<HTMLDivElement>(null);
  const canvasScrollRef = useRef<HTMLDivElement>(null);

  // Restore a local draft saved by either the visual builder or the classic
  // Homepage editor once we are on the client (avoids hydration mismatches).
  useEffect(() => {
    const draft = readDraft<HomepageContent>(HOME_COPY_DRAFT_KEY);
    if (draft) {
      resetContent(normalizeHomepageContent(draft));
      setRestoredDraft(true);
    }
    setHydrated(true);
  }, [resetContent]);

  const auto = useAutoSave<HomepageContent>({
    storageKey: HOME_COPY_DRAFT_KEY,
    value: content,
    enabled: hydrated,
    save: (value) => saveStorefrontContent('home', 'Homepage', value),
  });

  useEffect(() => {
    if (auto.status === 'saved') setRestoredDraft(false);
  }, [auto.status]);

  const activeSlides = useMemo(() => activeHeroSlides(entities.slides), [entities.slides]);
  const liveBanner = useMemo(() => pickLivePromoBanner(entities.banners), [entities.banners]);
  const liveTestimonials = useMemo(
    () => activeTestimonials(entities.testimonials),
    [entities.testimonials]
  );
  const liveSocialPosts = useMemo(
    () => activeSocialPosts(entities.socialPosts),
    [entities.socialPosts]
  );
  const selectedEntity = useMemo(
    () => (selectedEntityRaw ? parseBuilderEntity(selectedEntityRaw) : null),
    [selectedEntityRaw]
  );

  /* ---------------------------------------------------------------------- */
  /* Selection                                                              */
  /* ---------------------------------------------------------------------- */

  const scrollSectionIntoView = useCallback((id: HomepageSectionId) => {
    requestAnimationFrame(() => {
      const el = canvasRef.current?.querySelector<HTMLElement>(
        `[data-bg-section="${id}"]`
      );
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, []);

  const selectSection = useCallback(
    (id: HomepageSectionId, scroll = false) => {
      setSelectedSection(id);
      setSelectedField(null);
      setSelectedEntityRaw(null);
      setInspectorOpen(true);
      if (scroll) scrollSectionIntoView(id);
    },
    [scrollSectionIntoView]
  );

  const selectField = useCallback((path: string, sectionId: HomepageSectionId) => {
    setSelectedSection(sectionId);
    setSelectedField(path);
    setSelectedEntityRaw(null);
    setInspectorOpen(true);
  }, []);

  const selectEntity = useCallback((raw: string, sectionId: HomepageSectionId) => {
    setSelectedSection(sectionId);
    setSelectedField(null);
    setSelectedEntityRaw(raw);
    setInspectorOpen(true);
  }, []);

  /* ---------------------------------------------------------------------- */
  /* Content editing                                                        */
  /* ---------------------------------------------------------------------- */

  const handlePatchLayout = useCallback(
    (
      id: HomepageSectionId,
      patch: Partial<Pick<HomepageSectionSetting, 'visible' | 'spacing'>>
    ) => {
      updateContent((prev) => patchHomepageLayout(prev, id, patch));
    },
    [updateContent]
  );

  const handleMoveSection = useCallback(
    (id: HomepageSectionId, direction: -1 | 1) => {
      updateContent((prev) => moveHomepageSection(prev, id, direction));
    },
    [updateContent]
  );

  const handleReorderSections = useCallback(
    (orderedIds: HomepageSectionId[]) => {
      updateContent((prev) => {
        const current = normalizeHomepageLayout(prev.layout);
        const map = new Map(current.map((section) => [section.id, section]));
        const next = orderedIds
          .map((id) => map.get(id))
          .filter((section): section is HomepageSectionSetting => Boolean(section));
        for (const section of current) {
          if (!orderedIds.includes(section.id)) next.push(section);
        }
        return { ...prev, layout: { sections: next } };
      });
    },
    [updateContent]
  );

  /* ---------------------------------------------------------------------- */
  /* Collection entities (hero slides, promo, testimonials, social)         */
  /* ---------------------------------------------------------------------- */

  const handleMutateEntity = useCallback(
    async (
      table: HomepageEntityTable,
      action: HomepageEntityAction,
      id?: string | null,
      data?: Record<string, unknown>
    ): Promise<unknown> => {
      const row = await mutateHomepageEntity<
        HeroSlide | PromoBanner | Testimonial | SocialPost
      >(table, action, id, data);

      if (table === 'hero_slides') {
        const typed = row as HeroSlide | null;
        setEntities((prev) => ({
          ...prev,
          slides:
            action === 'delete'
              ? prev.slides.filter((item) => item.id !== id)
              : action === 'create'
                ? typed
                  ? [...prev.slides, typed]
                  : prev.slides
                : prev.slides.map((item) =>
                    item.id === id && typed ? typed : item
                  ),
        }));
      } else if (table === 'promo_banners') {
        const typed = row as PromoBanner | null;
        setEntities((prev) => ({
          ...prev,
          banners:
            action === 'delete'
              ? prev.banners.filter((item) => item.id !== id)
              : action === 'create'
                ? typed
                  ? [typed, ...prev.banners]
                  : prev.banners
                : prev.banners.map((item) =>
                    item.id === id && typed ? typed : item
                  ),
        }));
      } else if (table === 'testimonials') {
        const typed = row as Testimonial | null;
        setEntities((prev) => ({
          ...prev,
          testimonials:
            action === 'delete'
              ? prev.testimonials.filter((item) => item.id !== id)
              : action === 'create'
                ? typed
                  ? [...prev.testimonials, typed]
                  : prev.testimonials
                : prev.testimonials.map((item) =>
                    item.id === id && typed ? typed : item
                  ),
        }));
      } else {
        const typed = row as SocialPost | null;
        setEntities((prev) => ({
          ...prev,
          socialPosts:
            action === 'delete'
              ? prev.socialPosts.filter((item) => item.id !== id)
              : action === 'create'
                ? typed
                  ? [...prev.socialPosts, typed]
                  : prev.socialPosts
                : prev.socialPosts.map((item) =>
                    item.id === id && typed ? typed : item
                  ),
        }));
      }
      return row;
    },
    []
  );

  /* ---------------------------------------------------------------------- */
  /* Canvas interactions & highlight sync                                   */
  /* ---------------------------------------------------------------------- */

  const handleCanvasClickCapture = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      // Harmless preview controls (carousel arrows/dots, rail scroll buttons)
      // keep working while every other click selects something to edit.
      if (target.closest('[data-bg-allow-click]')) return;
      event.preventDefault();
      event.stopPropagation();

      const fieldEl = target.closest<HTMLElement>('[data-bg-field]');
      if (fieldEl) {
        const path = fieldEl.getAttribute('data-bg-field');
        if (path) {
          const sectionEl = fieldEl.closest<HTMLElement>('[data-bg-section]');
          const sectionId =
            (sectionEl?.getAttribute('data-bg-section') as HomepageSectionId | null) ??
            sectionIdFromFieldPath(path);
          selectField(path, sectionId);
          return;
        }
      }

      const entityEl = target.closest<HTMLElement>('[data-bg-entity]');
      if (entityEl) {
        const raw = entityEl.getAttribute('data-bg-entity');
        if (raw) {
          const sectionEl = entityEl.closest<HTMLElement>('[data-bg-section]');
          const sectionId =
            (sectionEl?.getAttribute('data-bg-section') as HomepageSectionId | null) ??
            sectionIdFromEntity(raw);
          selectEntity(raw, sectionId);
          return;
        }
      }

      const sectionEl = target.closest<HTMLElement>('[data-bg-section]');
      if (sectionEl) {
        const id = sectionEl.getAttribute('data-bg-section') as HomepageSectionId | null;
        if (id) selectSection(id);
      }
    },
    [selectEntity, selectField, selectSection]
  );

  // Links and buttons inside the live preview remain visible for realism, but
  // they must not navigate away or submit forms while the admin is editing.
  const handleCanvasKeyDownCapture = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-bg-allow-click]')) return;
      if (target?.closest('a, button, input[type="submit"], [role="button"]')) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    []
  );

  // Mirror the current selection onto live DOM nodes for outline highlights.
  useEffect(() => {
    const root = canvasRef.current;
    if (!root) return;
    root
      .querySelectorAll<HTMLElement>('[data-bg-field]')
      .forEach((el) => el.removeAttribute('data-bg-active'));
    if (selectedField) {
      const escaped = selectedField.replace(/["\\]/g, '\\$&');
      root
        .querySelectorAll<HTMLElement>(`[data-bg-field="${escaped}"]`)
        .forEach((el) => el.setAttribute('data-bg-active', 'true'));
    }
    root
      .querySelectorAll<HTMLElement>('[data-bg-entity]')
      .forEach((el) => el.removeAttribute('data-bg-entity-active'));
    if (selectedEntityRaw) {
      const escaped = selectedEntityRaw.replace(/["\\]/g, '\\$&');
      root
        .querySelectorAll<HTMLElement>(`[data-bg-entity="${escaped}"]`)
        .forEach((el) => el.setAttribute('data-bg-entity-active', 'true'));
    }
  }, [
    selectedField,
    selectedEntityRaw,
    content,
    activeSlides,
    liveBanner,
    liveTestimonials,
    liveSocialPosts,
  ]);

  /* ---------------------------------------------------------------------- */
  /* Save & shortcuts                                                       */
  /* ---------------------------------------------------------------------- */

  const handleManualSave = useCallback(async () => {
    if (manualSaving) return;
    setManualSaving(true);
    try {
      const ok = await auto.saveNow();
      if (ok) showToast('Homepage saved and published to the live store', 'success');
      else showToast('Could not save homepage changes. Check the save status.', 'error');
    } finally {
      setManualSaving(false);
    }
  }, [auto, manualSaving, showToast]);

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
          <span className="hidden sm:inline">Storefront editor</span>
        </Link>
        <span className="h-5 w-px bg-border-subtle" aria-hidden="true" />
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-royal_purple text-white">
            <Layers className="h-4 w-4" />
          </span>
          <div className="min-w-0 leading-tight">
            <p className="truncate font-display text-[13.5px] font-bold text-text-primary">
              Visual Builder
            </p>
            <p className="flex items-center gap-1.5 text-[10.5px] text-text-secondary">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Homepage · live preview
            </p>
          </div>
        </div>

        <BuilderPageSwitcher activePage={activePage} onPageChange={onPageChange} />

        <div className="ml-2 flex items-center gap-1">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-secondary hover:bg-ink-50 hover:text-text-primary disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            title="Redo (Ctrl+Shift+Z)"
            aria-label="Redo"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-secondary hover:bg-ink-50 hover:text-text-primary disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <span className="mx-1 h-5 w-px bg-border-subtle" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setLayersOpen((prev) => !prev)}
            title="Page outline"
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-semibold transition-colors cursor-pointer ${
              layersOpen
                ? 'bg-royal_purple text-white'
                : 'text-text-secondary hover:bg-ink-50 hover:text-text-primary'
            }`}
          >
            <Layers className="h-4 w-4" />
            <span className="hidden md:inline">Outline</span>
          </button>
          <button
            type="button"
            onClick={() => setInspectorOpen((prev) => !prev)}
            title="Toggle inspector"
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-semibold transition-colors cursor-pointer ${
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
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-royal_purple px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-royal_purple-hover disabled:opacity-60 cursor-pointer"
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
            href="/"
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
          <div
            ref={canvasScrollRef}
            className="h-full overflow-y-auto overflow-x-hidden p-3 sm:p-5 lg:p-6"
          >
            <div
              ref={canvasRef}
              onClickCapture={handleCanvasClickCapture}
              onKeyDownCapture={handleCanvasKeyDownCapture}
              onSubmitCapture={(event) => event.preventDefault()}
              className="vb-canvas relative mx-auto w-full max-w-[1320px] select-none overflow-hidden rounded-2xl bg-white shadow-[0_24px_60px_-30px_rgba(31,27,36,0.45)] ring-1 ring-black/5"
            >
              <StorefrontBuilderContext.Provider value={true}>
                <HomeClient
                  settings={initialData.settings}
                  slides={activeSlides}
                  heroProducts={initialData.heroProducts}
                  categories={initialData.categories}
                  categoryProductCounts={initialData.categoryProductCounts}
                  featured={initialData.featured}
                  newArrivals={initialData.newArrivals}
                  bestSellers={initialData.bestSellers}
                  deals={initialData.deals}
                  promoBanner={liveBanner}
                  testimonials={liveTestimonials}
                  socialPosts={liveSocialPosts}
                  content={content}
                  selectedSection={selectedSection}
                />
              </StorefrontBuilderContext.Provider>
            </div>
          </div>

          {layersOpen && (
            <BuilderLayers
              content={content}
              selectedSection={selectedSection}
              onSelectSection={(id) => {
                selectSection(id, true);
              }}
              onPatchLayout={handlePatchLayout}
              onMoveSection={handleMoveSection}
              onReorderSections={handleReorderSections}
              onClose={() => setLayersOpen(false)}
            />
          )}

          {!selectedSection && !layersOpen && (
            <div className="pointer-events-none absolute bottom-4 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-2 rounded-full bg-ink-900/85 px-3.5 py-2 text-[11.5px] font-medium text-white shadow-lg backdrop-blur sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-champagne_gold" />
              Click any text or section in the live page to edit it
            </div>
          )}
        </div>

        {/* Inspector */}
        {inspectorOpen && (
          <div className="fixed bottom-0 right-0 top-14 z-40 w-[min(380px,92vw)] border-l border-border-subtle bg-white shadow-2xl md:static md:top-auto md:z-auto md:h-full md:w-[380px] md:shrink-0 md:shadow-none">
            <BuilderInspector
              content={content}
              selectedSection={selectedSection}
              selectedField={selectedField}
              selectedEntity={selectedEntity}
              entities={entities}
              heroProducts={initialData.heroProducts}
              customSlidesActive={activeSlides.length > 0}
              onUpdateContent={updateContent}
              onPatchLayout={handlePatchLayout}
              onMoveSection={handleMoveSection}
              onMutateEntity={handleMutateEntity}
            />
          </div>
        )}
      </div>
    </div>
  );
}
