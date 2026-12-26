'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Eye, Layers, MousePointerClick } from 'lucide-react';
import {
  describeSiteField,
  type SiteFieldGroup,
  type SitePageDef,
} from '@/lib/site-builder';
import {
  SiteFieldControl,
  type SiteContent,
  type SiteUpdateFn,
} from '@/components/admin/visual-builder/SiteFields';

interface SitePageInspectorProps {
  page: SitePageDef;
  content: SiteContent;
  selectedField: string | null;
  onUpdate: SiteUpdateFn;
  livePath: string;
}

function GroupBlock({
  group,
  content,
  selectedField,
  onUpdate,
}: {
  group: SiteFieldGroup;
  content: SiteContent;
  selectedField: string | null;
  onUpdate: SiteUpdateFn;
}) {
  const containsSelected =
    selectedField !== null &&
    group.fields.some(
      (field) =>
        selectedField === field.path || selectedField.startsWith(`${field.path}.`)
    );
  const [open, setOpen] = useState(true);

  useEffect(() => {
    if (containsSelected) setOpen(true);
  }, [containsSelected]);

  return (
    <section className="overflow-hidden rounded-xl border border-border-subtle bg-white">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2.5 text-left"
      >
        <span className="min-w-0">
          <span className="block font-display text-[13px] font-bold text-text-primary">
            {group.title}
          </span>
          {group.hint && (
            <span className="mt-0.5 block text-[11px] leading-snug text-text-secondary">
              {group.hint}
            </span>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          <span className="rounded-full bg-ink-50 px-1.5 py-0.5 text-[9.5px] font-semibold text-text-secondary">
            {group.fields.length}
          </span>
          <ChevronDown
            className={`h-4 w-4 text-text-secondary transition-transform ${
              open ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>
      {open && (
        <div className="space-y-2.5 border-t border-border-subtle p-3">
          {group.fields.map((field) => (
            <SiteFieldControl
              key={field.path}
              field={field}
              content={content}
              selectedField={selectedField}
              onUpdate={onUpdate}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export function SitePageInspector({
  page,
  content,
  selectedField,
  onUpdate,
  livePath,
}: SitePageInspectorProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const totalFields = page.schema.groups.reduce((sum, group) => sum + group.fields.length, 0);
  const breadcrumb = selectedField ? describeSiteField(page.schema, selectedField) : null;

  useEffect(() => {
    if (!selectedField) {
      scrollRef.current?.scrollTo({ top: 0 });
      return;
    }
    const raf = requestAnimationFrame(() => {
      const root = scrollRef.current;
      if (!root) return;
      const nodes = Array.from(root.querySelectorAll<HTMLElement>('[data-field-path]'));
      const match =
        nodes.find((el) => el.dataset.fieldPath === selectedField) ??
        nodes.find((el) => {
          const path = el.dataset.fieldPath || '';
          return selectedField === path || selectedField.startsWith(`${path}.`);
        });
      match?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
    return () => cancelAnimationFrame(raf);
  }, [selectedField]);

  return (
    <aside className="flex h-full flex-col bg-white">
      <div className="border-b border-border-subtle p-4">
        <p className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-royal_purple">
          {page.group} · {totalFields} editable fields
        </p>
        <h2 className="mt-0.5 font-display text-[18px] font-bold leading-tight text-text-primary">
          {page.label}
        </h2>
        <p className="mt-0.5 text-[11.5px] leading-snug text-text-secondary">
          {page.description}
        </p>

        {breadcrumb && (
          <div className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-royal_purple-soft px-2.5 py-1.5 text-[11px] text-royal_purple">
            <span className="font-semibold">{breadcrumb.group}</span>
            <ChevronRight className="h-3 w-3 shrink-0" />
            <span className="truncate">{breadcrumb.label}</span>
          </div>
        )}
      </div>

      <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto p-4">
        {!selectedField && (
          <div className="rounded-xl border border-dashed border-royal_purple/30 bg-royal_purple-soft/40 p-3.5">
            <div className="flex items-start gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-royal_purple shadow-sm">
                <MousePointerClick className="h-4.5 w-4.5" />
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-[13.5px] font-bold text-text-primary">
                  Click any text on the page to edit
                </h3>
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-text-secondary">
                  Or pick a field below. Changes preview instantly and publish automatically.
                </p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-border-subtle bg-white px-2.5 py-2">
                <p className="font-display text-[18px] font-bold leading-none text-text-primary">
                  {page.schema.groups.length}
                </p>
                <p className="mt-1 text-[10.5px] text-text-secondary">Content groups</p>
              </div>
              <div className="rounded-lg border border-border-subtle bg-white px-2.5 py-2">
                <p className="font-display text-[18px] font-bold leading-none text-text-primary">
                  {totalFields}
                </p>
                <p className="mt-1 text-[10.5px] text-text-secondary">Editable fields</p>
              </div>
            </div>
          </div>
        )}

        {page.schema.groups.map((group) => (
          <GroupBlock
            key={group.title}
            group={group}
            content={content}
            selectedField={selectedField}
            onUpdate={onUpdate}
          />
        ))}

        <div className="space-y-2 rounded-xl bg-ink-50/60 p-3 text-[11.5px] leading-relaxed text-text-secondary">
          <div className="flex items-start gap-2">
            <Layers className="mt-0.5 h-3.5 w-3.5 shrink-0 text-royal_purple" />
            <p>
              Editing <span className="font-semibold text-text-primary">{page.label}</span>. Every
              change is saved to the live storefront for this page only.
            </p>
          </div>
          <div className="flex items-start gap-2">
            <Eye className="mt-0.5 h-3.5 w-3.5 shrink-0 text-royal_purple" />
            <p>
              Live URL:{' '}
              <span className="break-all font-semibold text-text-primary">{livePath}</span>
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}
