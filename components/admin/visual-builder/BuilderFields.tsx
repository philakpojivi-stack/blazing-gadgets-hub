'use client';

import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  getValueAtPath,
  setValueAtPath,
  type BuilderFieldDef,
} from '@/lib/homepage-builder';
import type {
  HomepageContent,
  SolutionItem,
  TrustBadge,
  WhyShopItem,
} from '@/lib/storefront-content';

interface BuilderFieldProps {
  field: BuilderFieldDef;
  content: HomepageContent;
  selectedField: string | null;
  onUpdate: (
    mutator: (prev: HomepageContent) => HomepageContent,
    coalesceKey?: string
  ) => void;
}

const inputClass =
  'w-full h-9 rounded-lg border border-border-subtle bg-white px-2.5 text-[12.5px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-royal_purple focus:ring-2 focus:ring-royal_purple/15';
const textareaClass =
  'w-full rounded-lg border border-border-subtle bg-white px-2.5 py-2 text-[12.5px] leading-relaxed text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-royal_purple focus:ring-2 focus:ring-royal_purple/15';

const TRUST_ICON_OPTIONS: { value: TrustBadge['icon']; label: string }[] = [
  { value: 'shield', label: 'Shield' },
  { value: 'award', label: 'Award' },
  { value: 'truck', label: 'Truck' },
  { value: 'globe', label: 'Globe' },
  { value: 'refresh', label: 'Refresh' },
];

function MiniLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-text-secondary mb-0.5">
      {children}
    </span>
  );
}

function RemoveButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="shrink-0 inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border-subtle text-text-secondary hover:text-destructive hover:border-destructive/40 hover:bg-red-50 cursor-pointer"
    >
      <Trash2 className="w-3.5 h-3.5" />
    </button>
  );
}

function AddButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-dashed border-royal_purple/40 text-[11.5px] font-semibold text-royal_purple hover:bg-royal_purple-soft cursor-pointer"
    >
      <Plus className="w-3.5 h-3.5" />
      {children}
    </button>
  );
}

function StringListField({
  field,
  content,
  onUpdate,
}: BuilderFieldProps) {
  const items = (getValueAtPath(content, field.path) as string[] | undefined) ?? [];
  const commit = (next: string[], coalesceKey?: string) =>
    onUpdate((prev) => setValueAtPath(prev, field.path, next), coalesceKey);

  return (
    <div className="space-y-1.5">
      {items.length === 0 && (
        <p className="text-[11.5px] text-text-secondary">No items yet.</p>
      )}
      {items.map((item, index) => (
        <div key={index} data-field-path={`${field.path}.${index}`} className="flex items-center gap-1.5">
          <input
            type="text"
            aria-label={`${field.label} ${index + 1}`}
            value={item}
            placeholder={`Item ${index + 1}`}
            onChange={(e) => {
              const next = items.slice();
              next[index] = e.target.value;
              commit(next, `${field.path}.${index}`);
            }}
            className={inputClass}
          />
          <RemoveButton
            label={`Remove item ${index + 1}`}
            onClick={() => commit(items.filter((_, i) => i !== index))}
          />
        </div>
      ))}
      <AddButton onClick={() => commit([...items, ''])}>Add item</AddButton>
    </div>
  );
}

function TrustBadgesField({ field, content, onUpdate }: BuilderFieldProps) {
  const items = (getValueAtPath(content, field.path) as TrustBadge[] | undefined) ?? [];
  const commit = (next: TrustBadge[], coalesceKey?: string) =>
    onUpdate((prev) => setValueAtPath(prev, field.path, next), coalesceKey);

  const updateItem = (index: number, patch: Partial<TrustBadge>, coalesceKey?: string) => {
    const next = items.map((item, i) => (i === index ? { ...item, ...patch } : item));
    commit(next, coalesceKey);
  };

  return (
    <div className="space-y-2">
      {items.map((item, index) => (
        <div
          key={index}
          data-field-path={`${field.path}.${index}.label`}
          className="rounded-lg border border-border-subtle bg-ink-50/40 p-2"
        >
          <div className="flex items-center gap-1.5">
            <select
              aria-label={`Badge ${index + 1} icon`}
              value={item.icon}
              onChange={(e) =>
                updateItem(index, { icon: e.target.value as TrustBadge['icon'] })
              }
              className="h-8 w-[92px] shrink-0 rounded-lg border border-border-subtle bg-white px-1.5 text-[11.5px] text-text-primary focus:outline-none focus:border-royal_purple"
            >
              {TRUST_ICON_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              aria-label={`Badge ${index + 1} label`}
              value={item.label}
              placeholder="Badge text"
              onChange={(e) =>
                updateItem(index, { label: e.target.value }, `${field.path}.${index}.label`)
              }
              className={inputClass}
            />
            <RemoveButton
              label={`Remove badge ${index + 1}`}
              onClick={() => commit(items.filter((_, i) => i !== index))}
            />
          </div>
        </div>
      ))}
      <AddButton
        onClick={() => commit([...items, { icon: 'shield', label: '' }])}
      >
        Add badge
      </AddButton>
    </div>
  );
}

function SolutionsField({ field, content, onUpdate }: BuilderFieldProps) {
  const items = (getValueAtPath(content, field.path) as SolutionItem[] | undefined) ?? [];
  const commit = (next: SolutionItem[], coalesceKey?: string) =>
    onUpdate((prev) => setValueAtPath(prev, field.path, next), coalesceKey);

  const updateItemField = (
    index: number,
    key: keyof SolutionItem,
    value: string
  ) => {
    const next = items.map((item, i) => (i === index ? { ...item, [key]: value } : item));
    commit(next, `${field.path}.${index}.${key}`);
  };

  return (
    <div className="space-y-2">
      {items.map((item, index) => (
        <div
          key={index}
          className="rounded-lg border border-border-subtle bg-ink-50/40 p-2.5 space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-text-secondary">
              Card {index + 1}
              {index >= 4 ? ' · hidden (max 4)' : ''}
            </span>
            <RemoveButton
              label={`Remove card ${index + 1}`}
              onClick={() => commit(items.filter((_, i) => i !== index))}
            />
          </div>
          <div data-field-path={`${field.path}.${index}.audience`}>
            <MiniLabel>Audience label</MiniLabel>
            <input
              type="text"
              value={item.audience}
              onChange={(e) => updateItemField(index, 'audience', e.target.value)}
              className={inputClass}
            />
          </div>
          <div data-field-path={`${field.path}.${index}.title`}>
            <MiniLabel>Title</MiniLabel>
            <input
              type="text"
              value={item.title}
              onChange={(e) => updateItemField(index, 'title', e.target.value)}
              className={inputClass}
            />
          </div>
          <div data-field-path={`${field.path}.${index}.description`}>
            <MiniLabel>Description</MiniLabel>
            <textarea
              rows={2}
              value={item.description}
              onChange={(e) => updateItemField(index, 'description', e.target.value)}
              className={textareaClass}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div data-field-path={`${field.path}.${index}.linkLabel`}>
              <MiniLabel>Link label</MiniLabel>
              <input
                type="text"
                value={item.linkLabel}
                onChange={(e) => updateItemField(index, 'linkLabel', e.target.value)}
                className={inputClass}
              />
            </div>
            <div data-field-path={`${field.path}.${index}.href`}>
              <MiniLabel>Link URL</MiniLabel>
              <input
                type="text"
                value={item.href}
                onChange={(e) => updateItemField(index, 'href', e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        </div>
      ))}
      {items.length > 4 && (
        <p className="text-[11px] text-text-secondary">
          Only the first four cards appear on the homepage.
        </p>
      )}
      <AddButton
        onClick={() =>
          commit([
            ...items,
            {
              title: 'New solution',
              audience: 'For you',
              description: '',
              linkLabel: 'Explore',
              href: '/products',
            },
          ])
        }
      >
        Add card
      </AddButton>
    </div>
  );
}

function WhyItemsField({ field, content, onUpdate }: BuilderFieldProps) {
  const items = (getValueAtPath(content, field.path) as WhyShopItem[] | undefined) ?? [];
  const commit = (next: WhyShopItem[], coalesceKey?: string) =>
    onUpdate((prev) => setValueAtPath(prev, field.path, next), coalesceKey);
  const updateField = (index: number, key: keyof WhyShopItem, value: string) => {
    const next = items.map((item, i) => (i === index ? { ...item, [key]: value } : item));
    commit(next, `${field.path}.${index}.${key}`);
  };

  return (
    <div className="space-y-2">
      {items.map((item, index) => (
        <div
          key={index}
          className="rounded-lg border border-border-subtle bg-ink-50/40 p-2.5 space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-text-secondary">
              Reason {index + 1}
            </span>
            <RemoveButton
              label={`Remove reason ${index + 1}`}
              onClick={() => commit(items.filter((_, i) => i !== index))}
            />
          </div>
          <div data-field-path={`${field.path}.${index}.title`}>
            <input
              type="text"
              aria-label={`Reason ${index + 1} title`}
              value={item.title}
              placeholder="Reason title"
              onChange={(e) => updateField(index, 'title', e.target.value)}
              className={inputClass}
            />
          </div>
          <div data-field-path={`${field.path}.${index}.body`}>
            <textarea
              rows={2}
              aria-label={`Reason ${index + 1} body`}
              value={item.body}
              placeholder="Reason description"
              onChange={(e) => updateField(index, 'body', e.target.value)}
              className={textareaClass}
            />
          </div>
        </div>
      ))}
      <AddButton
        onClick={() => commit([...items, { title: 'New reason', body: '' }])}
      >
        Add reason
      </AddButton>
    </div>
  );
}

export function BuilderFieldControl({
  field,
  content,
  selectedField,
  onUpdate,
}: BuilderFieldProps) {
  const kind = field.kind ?? 'text';
  const isSelected =
    selectedField === field.path ||
    (selectedField?.startsWith(`${field.path}.`) ?? false);
  const value = getValueAtPath(content, field.path);

  let control: React.ReactNode;
  if (kind === 'string-list') {
    control = <StringListField field={field} content={content} selectedField={selectedField} onUpdate={onUpdate} />;
  } else if (kind === 'trust-badges') {
    control = <TrustBadgesField field={field} content={content} selectedField={selectedField} onUpdate={onUpdate} />;
  } else if (kind === 'solutions') {
    control = <SolutionsField field={field} content={content} selectedField={selectedField} onUpdate={onUpdate} />;
  } else if (kind === 'why-items') {
    control = <WhyItemsField field={field} content={content} selectedField={selectedField} onUpdate={onUpdate} />;
  } else if (kind === 'textarea') {
    control = (
      <textarea
        rows={field.rows ?? 3}
        aria-label={field.label}
        value={String(value ?? '')}
        placeholder={field.placeholder}
        onChange={(e) =>
          onUpdate(
            (prev) => setValueAtPath(prev, field.path, e.target.value),
            field.path
          )
        }
        className={textareaClass}
      />
    );
  } else {
    control = (
      <input
        type="text"
        aria-label={field.label}
        value={String(value ?? '')}
        placeholder={field.placeholder}
        onChange={(e) =>
          onUpdate(
            (prev) => setValueAtPath(prev, field.path, e.target.value),
            field.path
          )
        }
        className={inputClass}
      />
    );
  }

  return (
    <div
      data-field-path={field.path}
      className={`rounded-xl border p-3 transition-colors ${
        isSelected
          ? 'border-royal_purple bg-royal_purple-soft/50 ring-2 ring-royal_purple/15'
          : 'border-border-subtle bg-white'
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[11.5px] font-semibold text-text-primary">{field.label}</span>
        {isSelected && (
          <span className="rounded-full bg-royal_purple px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.06em] text-white">
            Selected
          </span>
        )}
      </div>
      {field.hint && (
        <p className="mb-2 text-[11px] leading-snug text-text-secondary">{field.hint}</p>
      )}
      {control}
    </div>
  );
}
