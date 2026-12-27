'use client';

import React from 'react';
import { Sparkles } from 'lucide-react';
import type { Product } from '@/types';
import type { HomepageContent } from '@/lib/storefront-content';
import { getValueAtPath, setValueAtPath } from '@/lib/homepage-builder';
import {
  heroEyebrow,
  heroHook,
  heroOverridePath,
  heroSubheading,
} from '@/lib/hero-copy';

interface FeaturedHeroEditorProps {
  products: Product[];
  content: HomepageContent;
  selectedField: string | null;
  customSlidesActive?: boolean;
  onUpdate: (
    mutator: (prev: HomepageContent) => HomepageContent,
    coalesceKey?: string
  ) => void;
}

const inputClass =
  'w-full h-9 rounded-lg border border-border-subtle bg-white px-2.5 text-[12.5px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-royal_purple focus:ring-2 focus:ring-royal_purple/15';
const textareaClass =
  'w-full rounded-lg border border-border-subtle bg-white px-2.5 py-2 text-[12.5px] leading-relaxed text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-royal_purple focus:ring-2 focus:ring-royal_purple/15';

function FieldShell({
  path,
  label,
  selected,
  children,
}: {
  path: string;
  label: string;
  selected: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      data-field-path={path}
      className={`rounded-lg border p-2 transition-colors ${
        selected
          ? 'border-royal_purple bg-royal_purple-soft/60 ring-2 ring-royal_purple/15'
          : 'border-border-subtle bg-white'
      }`}
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <label
          htmlFor={path}
          className="text-[10px] font-semibold uppercase tracking-[0.08em] text-text-secondary"
        >
          {label}
        </label>
        {selected && (
          <span className="rounded-full bg-royal_purple px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.06em] text-white">
            Selected
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

/**
 * Text-only editor for the automatic hero slides built from Featured products.
 * Editors can rewrite each item's hook (plus optional eyebrow/subheading)
 * without replacing the carousel with image-based custom hero slides.
 */
export function FeaturedHeroEditor({
  products,
  content,
  selectedField,
  customSlidesActive = false,
  onUpdate,
}: FeaturedHeroEditorProps) {
  if (products.length === 0) {
    return (
      <section className="rounded-xl border border-dashed border-border-subtle bg-ink-50/40 p-3">
        <h4 className="font-display text-[13px] font-bold text-text-primary">
          Featured items
        </h4>
        <p className="mt-1 text-[11.5px] leading-snug text-text-secondary">
          No featured products with images yet. Mark products as Featured in the products
          admin to build the automatic hero carousel.
        </p>
      </section>
    );
  }

  const updateField = (path: string, value: string) => {
    onUpdate((prev) => setValueAtPath(prev, path, value), path);
  };

  return (
    <section className="space-y-2.5">
      <div>
        <h4 className="flex items-center gap-1.5 font-display text-[13px] font-bold text-text-primary">
          <Sparkles className="h-3.5 w-3.5 text-royal_purple" />
          Featured items
        </h4>
        <p className="mt-0.5 text-[11.5px] leading-snug text-text-secondary">
          Fields show the copy currently live on the storefront. Edit any field to save an
          override, or clear it to restore the automatic copy.
        </p>
      </div>

      {customSlidesActive && (
        <p className="rounded-lg bg-amber-50 px-2.5 py-2 text-[11px] leading-snug text-amber-800">
          Custom hero slides are active and currently replace the automatic featured
          carousel. Hide or delete them below to show these featured items again.
        </p>
      )}

      <div className="space-y-2">
        {products.map((product, index) => {
          const hookPath = heroOverridePath(product.id, 'hook');
          const eyebrowPath = heroOverridePath(product.id, 'eyebrow');
          const subheadingPath = heroOverridePath(product.id, 'subheading');
          const rawHook = String(getValueAtPath(content, hookPath) ?? '');
          const rawEyebrow = String(getValueAtPath(content, eyebrowPath) ?? '');
          const rawSubheading = String(getValueAtPath(content, subheadingPath) ?? '');
          // Show the copy that is actually rendered on the storefront as a real
          // editable value (not an empty grey placeholder) so editors can click
          // and rewrite the hero hook immediately.
          const hookValue = rawHook.trim() ? rawHook : heroHook(product);
          const eyebrowValue = rawEyebrow.trim() ? rawEyebrow : heroEyebrow(product);
          const subheadingValue = rawSubheading.trim()
            ? rawSubheading
            : heroSubheading(product);

          return (
            <div
              key={product.id}
              className="space-y-1.5 rounded-xl border border-border-subtle bg-ink-50/40 p-2.5"
            >
              <div className="flex items-start gap-2 px-0.5">
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-royal_purple-soft text-[10px] font-bold text-royal_purple">
                  {index + 1}
                </span>
                <p
                  className="line-clamp-2 text-[11.5px] font-semibold leading-snug text-text-primary"
                  title={product.title}
                >
                  {product.title}
                </p>
              </div>

              <FieldShell path={hookPath} label="Hook headline" selected={selectedField === hookPath}>
                <input
                  id={hookPath}
                  type="text"
                  aria-label={`Featured item ${index + 1} hook headline`}
                  value={hookValue}
                  placeholder="Hero hook headline"
                  onChange={(e) => updateField(hookPath, e.target.value)}
                  className={inputClass}
                />
              </FieldShell>

              <FieldShell path={eyebrowPath} label="Eyebrow" selected={selectedField === eyebrowPath}>
                <input
                  id={eyebrowPath}
                  type="text"
                  aria-label={`Featured item ${index + 1} eyebrow`}
                  value={eyebrowValue}
                  placeholder="Hero eyebrow"
                  onChange={(e) => updateField(eyebrowPath, e.target.value)}
                  className={inputClass}
                />
              </FieldShell>

              <FieldShell
                path={subheadingPath}
                label="Subheading"
                selected={selectedField === subheadingPath}
              >
                <textarea
                  id={subheadingPath}
                  rows={2}
                  aria-label={`Featured item ${index + 1} subheading`}
                  value={subheadingValue}
                  placeholder="Hero subheading"
                  onChange={(e) => updateField(subheadingPath, e.target.value)}
                  className={textareaClass}
                />
              </FieldShell>
            </div>
          );
        })}
      </div>

      <p className="text-[10.5px] leading-snug text-text-secondary">
        Order matches the featured carousel. To add or remove featured items, update the
        Featured flag on products.
      </p>
    </section>
  );
}
