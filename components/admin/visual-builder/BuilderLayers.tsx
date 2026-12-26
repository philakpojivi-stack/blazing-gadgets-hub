'use client';

import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  GripVertical,
  Layers,
  X,
} from 'lucide-react';
import {
  HOMEPAGE_SECTION_META,
  normalizeHomepageLayout,
  type HomepageContent,
  type HomepageSectionId,
  type HomepageSectionSetting,
} from '@/lib/storefront-content';

interface BuilderLayersProps {
  content: HomepageContent;
  selectedSection: HomepageSectionId | null;
  onSelectSection: (id: HomepageSectionId) => void;
  onPatchLayout: (
    id: HomepageSectionId,
    patch: Partial<Pick<HomepageSectionSetting, 'visible' | 'spacing'>>
  ) => void;
  onMoveSection: (id: HomepageSectionId, direction: -1 | 1) => void;
  onReorderSections: (orderedIds: HomepageSectionId[]) => void;
  onClose: () => void;
}

/**
 * Floating page outline: drag to reorder sections, toggle visibility and move
 * sections up/down. Mirrors Elementor's Navigator panel.
 */
export function BuilderLayers({
  content,
  selectedSection,
  onSelectSection,
  onPatchLayout,
  onMoveSection,
  onReorderSections,
  onClose,
}: BuilderLayersProps) {
  const sections = useMemo(
    () => normalizeHomepageLayout(content.layout),
    [content.layout]
  );
  const [draggingId, setDraggingId] = useState<HomepageSectionId | null>(null);
  const [dragOverId, setDragOverId] = useState<HomepageSectionId | null>(null);

  const handleDrop = (targetId: HomepageSectionId) => {
    if (draggingId && draggingId !== targetId) {
      const ids = sections.map((section) => section.id);
      const from = ids.indexOf(draggingId);
      const to = ids.indexOf(targetId);
      if (from >= 0 && to >= 0) {
        const next = ids.slice();
        next.splice(from, 1);
        next.splice(to, 0, draggingId);
        onReorderSections(next);
      }
    }
    setDraggingId(null);
    setDragOverId(null);
  };

  return (
    <div className="absolute left-3 top-3 bottom-3 z-30 flex w-[270px] flex-col overflow-hidden rounded-2xl border border-border-subtle bg-white shadow-[0_24px_60px_-20px_rgba(31,27,36,0.35)]">
      <div className="flex items-center justify-between gap-2 border-b border-border-subtle px-3.5 py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-royal_purple-soft text-royal_purple">
            <Layers className="h-4 w-4" />
          </span>
          <div>
            <p className="font-display text-[13.5px] font-bold leading-tight text-text-primary">
              Page outline
            </p>
            <p className="text-[10.5px] text-text-secondary">
              Drag to reorder · {sections.length} sections
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close outline"
          className="rounded-md p-1.5 text-text-secondary hover:bg-ink-50 hover:text-text-primary cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-1 overflow-y-auto p-2">
        {sections.map((section, index) => {
          const meta = HOMEPAGE_SECTION_META[section.id];
          const active = selectedSection === section.id;
          const isDragging = draggingId === section.id;
          const isDragOver = dragOverId === section.id && draggingId !== section.id;
          return (
            <div
              key={section.id}
              draggable
              onDragStart={(e) => {
                setDraggingId(section.id);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', section.id);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                setDragOverId(section.id);
              }}
              onDragLeave={() => {
                setDragOverId((prev) => (prev === section.id ? null : prev));
              }}
              onDrop={(e) => {
                e.preventDefault();
                handleDrop(section.id);
              }}
              onDragEnd={() => {
                setDraggingId(null);
                setDragOverId(null);
              }}
              className={`group flex items-center gap-1 rounded-lg border px-1.5 py-1.5 transition-all ${
                active
                  ? 'border-royal_purple bg-royal_purple-soft'
                  : 'border-transparent hover:border-border-subtle hover:bg-ink-50/60'
              } ${isDragging ? 'opacity-45' : ''} ${
                isDragOver ? 'border-royal_purple ring-2 ring-royal_purple/20' : ''
              }`}
            >
              <span
                title="Drag to reorder"
                className="flex h-7 w-5 shrink-0 items-center justify-center text-text-secondary/60 group-hover:text-text-secondary cursor-grab active:cursor-grabbing"
              >
                <GripVertical className="h-3.5 w-3.5" />
              </span>
              <button
                type="button"
                onClick={() => onSelectSection(section.id)}
                className="min-w-0 flex-1 text-left cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <span
                    className={`text-[10px] font-bold tabular-nums ${
                      active ? 'text-royal_purple' : 'text-text-secondary'
                    }`}
                  >
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span
                    className={`truncate text-[12px] font-semibold ${
                      section.visible ? 'text-text-primary' : 'text-text-secondary line-through'
                    }`}
                  >
                    {meta.label}
                  </span>
                </span>
                <span className="block truncate pl-[22px] text-[10px] leading-tight text-text-secondary">
                  {section.visible
                    ? section.spacing === 'normal'
                      ? meta.description
                      : `${section.spacing} spacing`
                    : 'Hidden from homepage'}
                </span>
              </button>
              <div className="flex shrink-0 items-center">
                <button
                  type="button"
                  onClick={() =>
                    onMoveSection(section.id, -1)
                  }
                  disabled={index === 0}
                  aria-label={`Move ${meta.label} up`}
                  title="Move up"
                  className="flex h-6 w-6 items-center justify-center rounded-md text-text-secondary hover:text-royal_purple hover:bg-white disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onMoveSection(section.id, 1)
                  }
                  disabled={index === sections.length - 1}
                  aria-label={`Move ${meta.label} down`}
                  title="Move down"
                  className="flex h-6 w-6 items-center justify-center rounded-md text-text-secondary hover:text-royal_purple hover:bg-white disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onPatchLayout(section.id, { visible: !section.visible })
                  }
                  aria-label={
                    section.visible
                      ? `Hide ${meta.label}`
                      : `Show ${meta.label}`
                  }
                  title={section.visible ? 'Hide section' : 'Show section'}
                  className={`flex h-6 w-6 items-center justify-center rounded-md cursor-pointer ${
                    section.visible
                      ? 'text-text-secondary hover:text-royal_purple hover:bg-white'
                      : 'bg-royal_purple text-white hover:bg-royal_purple-hover'
                  }`}
                >
                  {section.visible ? (
                    <Eye className="h-3.5 w-3.5" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="border-t border-border-subtle px-3.5 py-2 text-[10.5px] leading-snug text-text-secondary">
        Hidden sections stay editable here and can be shown again anytime. The live page
        updates as soon as changes are saved.
      </div>
    </div>
  );
}
