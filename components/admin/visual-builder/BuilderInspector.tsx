'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  Layers,
  MousePointerClick,
} from 'lucide-react';
import {
  BUILDER_SECTION_SCHEMAS,
  SECTION_SPACING_OPTIONS,
  describeBuilderField,
  type BuilderFieldGroup,
  type HomepageAdminEntities,
  type ParsedBuilderEntity,
} from '@/lib/homepage-builder';
import {
  HOMEPAGE_SECTION_META,
  type HomepageContent,
  type HomepageSectionId,
  type HomepageSectionSetting,
} from '@/lib/storefront-content';
import type { HomepageEntityAction, HomepageEntityTable } from '@/lib/storefront-admin';
import { BuilderFieldControl } from '@/components/admin/visual-builder/BuilderFields';
import { FeaturedHeroEditor } from '@/components/admin/visual-builder/FeaturedHeroEditor';
import { HomepageEntityPanel } from '@/components/admin/visual-builder/HomepageEntityPanel';
import type { Product } from '@/types';

interface BuilderInspectorProps {
  content: HomepageContent;
  selectedSection: HomepageSectionId | null;
  selectedField: string | null;
  selectedEntity: ParsedBuilderEntity | null;
  entities: HomepageAdminEntities;
  heroProducts: Product[];
  customSlidesActive?: boolean;
  onUpdateContent: (
    mutator: (prev: HomepageContent) => HomepageContent,
    coalesceKey?: string
  ) => void;
  onPatchLayout: (
    id: HomepageSectionId,
    patch: Partial<Pick<HomepageSectionSetting, 'visible' | 'spacing'>>
  ) => void;
  onMoveSection: (id: HomepageSectionId, direction: -1 | 1) => void;
  onMutateEntity: (
    table: HomepageEntityTable,
    action: HomepageEntityAction,
    id?: string | null,
    data?: Record<string, unknown>
  ) => Promise<unknown>;
}

function FieldGroup({
  group,
  content,
  selectedField,
  onUpdate,
}: {
  group: BuilderFieldGroup;
  content: HomepageContent;
  selectedField: string | null;
  onUpdate: BuilderInspectorProps['onUpdateContent'];
}) {
  const containsSelected =
    selectedField !== null &&
    group.fields.some(
      (field) =>
        selectedField === field.path || selectedField.startsWith(`${field.path}.`)
    );
  const [open, setOpen] = useState(!group.collapsible || containsSelected);

  useEffect(() => {
    if (containsSelected) setOpen(true);
  }, [containsSelected]);

  const fields = (
    <div className="space-y-2.5">
      {group.fields.map((field) => (
        <BuilderFieldControl
          key={field.path}
          field={field}
          content={content}
          selectedField={selectedField}
          onUpdate={onUpdate}
        />
      ))}
    </div>
  );

  if (!group.collapsible) {
    return (
      <section>
        <h4 className="mb-1 font-display text-[13.5px] font-bold text-text-primary">
          {group.title}
        </h4>
        {group.hint && (
          <p className="mb-2.5 text-[11.5px] leading-snug text-text-secondary">
            {group.hint}
          </p>
        )}
        {fields}
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-border-subtle bg-white">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left cursor-pointer"
      >
        <span>
          <span className="block font-display text-[13px] font-bold text-text-primary">
            {group.title}
          </span>
          {group.hint && (
            <span className="mt-0.5 block text-[11px] leading-snug text-text-secondary">
              {group.hint}
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-text-secondary transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>
      {open && <div className="border-t border-border-subtle p-3">{fields}</div>}
    </section>
  );
}

export function BuilderInspector({
  content,
  selectedSection,
  selectedField,
  selectedEntity,
  entities,
  heroProducts,
  customSlidesActive = false,
  onUpdateContent,
  onPatchLayout,
  onMoveSection,
  onMutateEntity,
}: BuilderInspectorProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!selectedField) {
      scrollRef.current?.scrollTo({ top: 0 });
      return;
    }
    const raf = requestAnimationFrame(() => {
      const root = scrollRef.current;
      if (!root) return;
      const nodes = Array.from(root.querySelectorAll<HTMLElement>('[data-field-path]'));
      const match = nodes.find((el) => {
        const path = el.dataset.fieldPath || '';
        return selectedField === path || selectedField.startsWith(`${path}.`);
      });
      match?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
    return () => cancelAnimationFrame(raf);
  }, [selectedField, selectedSection]);

  if (!selectedSection) {
    const total = content.layout.sections.length;
    const hidden = content.layout.sections.filter((section) => !section.visible).length;
    return (
      <aside className="flex h-full flex-col bg-white">
        <div className="border-b border-border-subtle px-4 py-3">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-royal_purple">
            Inspector
          </p>
          <h2 className="font-display text-[17px] font-bold text-text-primary">Homepage</h2>
        </div>
        <div className="flex-1 overflow-y-auto p-4">
          <div className="rounded-xl border border-dashed border-royal_purple/30 bg-royal_purple-soft/40 p-4 text-center">
            <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-white text-royal_purple shadow-sm">
              <MousePointerClick className="h-5 w-5" />
            </span>
            <h3 className="mt-2.5 font-display text-[14.5px] font-bold text-text-primary">
              Click anything on the page to edit
            </h3>
            <p className="mt-1 text-[12px] leading-relaxed text-text-secondary">
              Click text to change its words. Click a section background to manage the
              whole section. Changes preview instantly and save automatically.
            </p>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-border-subtle bg-white p-3">
              <p className="font-display text-[20px] font-bold leading-none text-text-primary">
                {total}
              </p>
              <p className="mt-1 text-[11px] text-text-secondary">Sections</p>
            </div>
            <div className="rounded-xl border border-border-subtle bg-white p-3">
              <p className="font-display text-[20px] font-bold leading-none text-text-primary">
                {hidden}
              </p>
              <p className="mt-1 text-[11px] text-text-secondary">Hidden</p>
            </div>
          </div>

          <div className="mt-5 space-y-2 text-[12px] leading-relaxed text-text-secondary">
            <div className="flex items-start gap-2">
              <Layers className="mt-0.5 h-3.5 w-3.5 shrink-0 text-royal_purple" />
              <p>
                Open <span className="font-semibold text-text-primary">Outline</span> in the
                toolbar to reorder sections, hide or show them, or adjust spacing.
              </p>
            </div>
            <div className="flex items-start gap-2">
              <Eye className="mt-0.5 h-3.5 w-3.5 shrink-0 text-royal_purple" />
              <p>
                Hero slides, promo banners, testimonials and social posts use their own{' '}
                <span className="font-semibold text-text-primary">Save &amp; publish</span>{' '}
                button in the inspector and go live immediately.
              </p>
            </div>
          </div>
        </div>
      </aside>
    );
  }

  const meta = HOMEPAGE_SECTION_META[selectedSection];
  const schema = BUILDER_SECTION_SCHEMAS[selectedSection];
  const setting =
    content.layout.sections.find((section) => section.id === selectedSection) ?? {
      id: selectedSection,
      visible: true,
      spacing: 'normal' as const,
    };
  const sectionIndex = content.layout.sections.findIndex(
    (section) => section.id === selectedSection
  );
  const sectionCount = content.layout.sections.length;
  const heroOverrideMatch = selectedField?.match(
    /^heroProductOverrides\.([^.]+)\.(hook|eyebrow|subheading)$/
  );
  let breadcrumb = selectedField
    ? describeBuilderField(selectedSection, selectedField)
    : null;
  if (!breadcrumb && heroOverrideMatch) {
    const productIndex = heroProducts.findIndex(
      (product) => product.id === heroOverrideMatch[1]
    );
    const product = productIndex >= 0 ? heroProducts[productIndex] : null;
    const fieldLabel =
      heroOverrideMatch[2] === 'hook'
        ? 'Hook headline'
        : heroOverrideMatch[2] === 'eyebrow'
          ? 'Eyebrow'
          : 'Subheading';
    breadcrumb = {
      group: 'Featured items',
      label: product ? `${productIndex + 1}. ${product.title} · ${fieldLabel}` : fieldLabel,
    };
  }

  const entityPanel = schema.entity ? (
    <HomepageEntityPanel
      kind={schema.entity}
      entities={entities}
      selectedEntity={selectedEntity}
      onMutate={onMutateEntity}
    />
  ) : null;

  const featuredHeroEditor =
    selectedSection === 'hero' ? (
      <FeaturedHeroEditor
        products={heroProducts}
        content={content}
        selectedField={selectedField}
        customSlidesActive={customSlidesActive}
        onUpdate={onUpdateContent}
      />
    ) : null;

  const groups = schema.groups.map((group) => (
    <FieldGroup
      key={`${selectedSection}-${group.title}`}
      group={group}
      content={content}
      selectedField={selectedField}
      onUpdate={onUpdateContent}
    />
  ));

  const entityFirst = schema.entity === 'heroSlides' || schema.entity === 'promo';

  return (
    <aside className="flex h-full flex-col bg-white">
      <div className="border-b border-border-subtle p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-royal_purple">
              Section{sectionIndex >= 0 ? ` ${sectionIndex + 1} of ${sectionCount}` : ''}
            </p>
            <h2 className="font-display text-[18px] font-bold leading-tight text-text-primary">
              {meta.label}
            </h2>
            <p className="mt-0.5 text-[11.5px] leading-snug text-text-secondary">
              {meta.description}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onPatchLayout(selectedSection, { visible: !setting.visible })}
            title={setting.visible ? 'Hide section' : 'Show section'}
            aria-label={setting.visible ? 'Hide section' : 'Show section'}
            className={`shrink-0 inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
              setting.visible
                ? 'border-border-subtle bg-white text-text-secondary hover:text-royal_purple hover:border-royal_purple/40'
                : 'border-royal_purple bg-royal_purple text-white'
            }`}
          >
            {setting.visible ? (
              <Eye className="h-4 w-4" />
            ) : (
              <EyeOff className="h-4 w-4" />
            )}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-border-subtle bg-ink-50/60 p-0.5">
            {SECTION_SPACING_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() =>
                  onPatchLayout(selectedSection, { spacing: option.value })
                }
                className={`h-7 px-2.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                  setting.spacing === option.value
                    ? 'bg-white text-royal_purple shadow-sm'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => onMoveSection(selectedSection, -1)}
              disabled={sectionIndex <= 0}
              title="Move section up"
              aria-label="Move section up"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle text-text-secondary hover:text-royal_purple hover:border-royal_purple/40 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onMoveSection(selectedSection, 1)}
              disabled={sectionIndex < 0 || sectionIndex >= sectionCount - 1}
              title="Move section down"
              aria-label="Move section down"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle text-text-secondary hover:text-royal_purple hover:border-royal_purple/40 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>
        </div>

        {!setting.visible && (
          <p className="mt-2.5 rounded-lg bg-amber-50 px-2.5 py-2 text-[11.5px] leading-snug text-amber-800">
            This section is hidden from the live homepage. Use the eye button above to
            show it again.
          </p>
        )}

        {breadcrumb && (
          <div className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-royal_purple-soft px-2.5 py-1.5 text-[11px] text-royal_purple">
            <span className="font-semibold">{breadcrumb.group}</span>
            <ChevronRight className="h-3 w-3 shrink-0" />
            <span className="truncate">{breadcrumb.label}</span>
          </div>
        )}
      </div>

      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4">
        {featuredHeroEditor}
        {entityFirst && entityPanel}
        {groups}
        {!entityFirst && entityPanel}
      </div>
    </aside>
  );
}
