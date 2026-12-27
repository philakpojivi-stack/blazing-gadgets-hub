'use client';

import React from 'react';
import Image from 'next/image';
import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
import { getValueAtPath, setValueAtPath } from '@/lib/homepage-builder';
import type { SiteFieldDef } from '@/lib/site-builder';

export type SiteContent = Record<string, unknown>;
export type SiteUpdateFn = (
  mutator: (prev: SiteContent) => SiteContent,
  coalesceKey?: string
) => void;

const inputClass =
  'w-full h-9 rounded-lg border border-border-subtle bg-white px-2.5 text-[12.5px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-royal_purple focus:ring-2 focus:ring-royal_purple/15';
const textareaClass =
  'w-full rounded-lg border border-border-subtle bg-white px-2.5 py-2 text-[12.5px] leading-relaxed text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-royal_purple focus:ring-2 focus:ring-royal_purple/15';

function MiniLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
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
      className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border-subtle text-text-secondary hover:border-destructive/40 hover:bg-red-50 hover:text-destructive"
    >
      <Trash2 className="h-3.5 w-3.5" />
    </button>
  );
}

function AddButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-dashed border-royal_purple/40 px-2.5 text-[11.5px] font-semibold text-royal_purple hover:bg-royal_purple-soft"
    >
      <Plus className="h-3.5 w-3.5" />
      {children}
    </button>
  );
}

function isHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

interface InnerControlProps {
  field: SiteFieldDef;
  content: SiteContent;
  onUpdate: SiteUpdateFn;
}

function PrimitiveControl({ field, content, onUpdate }: InnerControlProps) {
  const value = getValueAtPath(content, field.path);
  const path = field.path;

  if (field.kind === 'boolean') {
    const checked = Boolean(value);
    return (
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={field.label}
        onClick={() => onUpdate((prev) => setValueAtPath(prev, path, !checked))}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
          checked ? 'bg-royal_purple' : 'bg-ink-200'
        }`}
      >
        <span
          className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-[22px]' : 'translate-x-[3px]'
          }`}
          style={{ width: 18, height: 18 }}
        />
      </button>
    );
  }

  if (field.kind === 'number') {
    return (
      <input
        type="number"
        aria-label={field.label}
        value={value === null || value === undefined ? '' : String(value)}
        placeholder={field.placeholder}
        onChange={(e) =>
          onUpdate(
            (prev) => setValueAtPath(prev, path, Number(e.target.value) || 0),
            path
          )
        }
        className={inputClass}
      />
    );
  }

  if (field.kind === 'select' && field.options) {
    return (
      <select
        aria-label={field.label}
        value={String(value ?? '')}
        onChange={(e) => onUpdate((prev) => setValueAtPath(prev, path, e.target.value), path)}
        className={inputClass}
      >
        {field.options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  }

  if (field.kind === 'color') {
    const text = String(value ?? '');
    const pickerValue = isHexColor(text) ? text : '#5B2E91';
    return (
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${field.label} picker`}
          value={pickerValue}
          onChange={(e) => onUpdate((prev) => setValueAtPath(prev, path, e.target.value), path)}
          className="h-9 w-11 shrink-0 cursor-pointer rounded-lg border border-border-subtle bg-white p-1"
        />
        <input
          type="text"
          aria-label={field.label}
          value={text}
          placeholder="#5B2E91"
          onChange={(e) => onUpdate((prev) => setValueAtPath(prev, path, e.target.value), path)}
          className={inputClass}
        />
      </div>
    );
  }

  if (field.kind === 'image') {
    const text = String(value ?? '');
    return (
      <div className="space-y-2">
        {text.trim() && (
          <div className="relative h-20 w-full overflow-hidden rounded-lg border border-border-subtle bg-ink-50">
            <Image
              src={text}
              alt=""
              fill
              unoptimized
              sizes="320px"
              className="object-contain p-1.5"
            />
          </div>
        )}
        <input
          type="text"
          aria-label={field.label}
          value={text}
          placeholder={field.placeholder ?? 'https://…'}
          onChange={(e) => onUpdate((prev) => setValueAtPath(prev, path, e.target.value), path)}
          className={inputClass}
        />
      </div>
    );
  }

  if (field.kind === 'textarea') {
    return (
      <textarea
        rows={field.rows ?? 3}
        aria-label={field.label}
        value={String(value ?? '')}
        placeholder={field.placeholder}
        onChange={(e) => onUpdate((prev) => setValueAtPath(prev, path, e.target.value), path)}
        className={textareaClass}
      />
    );
  }

  return (
    <input
      type="text"
      aria-label={field.label}
      value={String(value ?? '')}
      placeholder={field.placeholder ?? (field.kind === 'url' ? '/products or https://…' : undefined)}
      onChange={(e) => onUpdate((prev) => setValueAtPath(prev, path, e.target.value), path)}
      className={inputClass}
    />
  );
}

function StringListControl({ field, content, onUpdate }: InnerControlProps) {
  const items = (getValueAtPath(content, field.path) as string[] | undefined) ?? [];
  const commit = (next: string[], coalesceKey?: string) =>
    onUpdate((prev) => setValueAtPath(prev, field.path, next), coalesceKey);

  return (
    <div className="space-y-1.5">
      {items.length === 0 && <p className="text-[11.5px] text-text-secondary">No items yet.</p>}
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

function LinkListControl({ field, content, onUpdate }: InnerControlProps) {
  const items = (getValueAtPath(content, field.path) as Array<{ label: string; href: string }> | undefined) ?? [];
  const commit = (next: Array<{ label: string; href: string }>, coalesceKey?: string) =>
    onUpdate((prev) => setValueAtPath(prev, field.path, next), coalesceKey);

  return (
    <div className="space-y-2">
      {items.length === 0 && <p className="text-[11.5px] text-text-secondary">No links yet.</p>}
      {items.map((item, index) => (
        <div key={index} className="rounded-lg border border-border-subtle bg-ink-50/40 p-2">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-text-secondary">
              {field.itemLabel ?? 'Link'} {index + 1}
            </span>
            <RemoveButton
              label={`Remove ${field.itemLabel ?? 'link'} ${index + 1}`}
              onClick={() => commit(items.filter((_, i) => i !== index))}
            />
          </div>
          <div className="space-y-1.5">
            <div data-field-path={`${field.path}.${index}.label`}>
              <MiniLabel>Label</MiniLabel>
              <input
                type="text"
                aria-label={`${field.label} ${index + 1} label`}
                value={item.label}
                placeholder="Link label"
                onChange={(e) =>
                  commit(
                    items.map((row, i) =>
                      i === index ? { ...row, label: e.target.value } : row
                    ),
                    `${field.path}.${index}.label`
                  )
                }
                className={inputClass}
              />
            </div>
            <div data-field-path={`${field.path}.${index}.href`}>
              <MiniLabel>URL</MiniLabel>
              <input
                type="text"
                aria-label={`${field.label} ${index + 1} URL`}
                value={item.href}
                placeholder="/products"
                onChange={(e) =>
                  commit(
                    items.map((row, i) =>
                      i === index ? { ...row, href: e.target.value } : row
                    ),
                    `${field.path}.${index}.href`
                  )
                }
                className={inputClass}
              />
            </div>
          </div>
        </div>
      ))}
      <AddButton
        onClick={() =>
          commit([...items, { label: 'New link', href: '/products' }])
        }
      >
        Add {(field.itemLabel ?? 'link').toLowerCase()}
      </AddButton>
    </div>
  );
}

function blankItem(field: SiteFieldDef): Record<string, unknown> {
  if (field.addItem) return { ...field.addItem };
  const item: Record<string, unknown> = {};
  for (const sub of field.fields ?? []) {
    item[sub.path] = sub.kind === 'boolean' ? false : sub.kind === 'number' ? 0 : '';
  }
  return item;
}

function ObjectListControl({
  field,
  content,
  selectedField,
  onUpdate,
}: InnerControlProps & { selectedField: string | null }) {
  const items = (getValueAtPath(content, field.path) as Array<Record<string, unknown>> | undefined) ?? [];
  const commit = (next: Array<Record<string, unknown>>, coalesceKey?: string) =>
    onUpdate((prev) => setValueAtPath(prev, field.path, next), coalesceKey);
  const noun = field.itemLabel ?? 'Item';

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const next = items.slice();
    [next[index], next[target]] = [next[target], next[index]];
    commit(next);
  };

  return (
    <div className="space-y-2">
      {items.length === 0 && <p className="text-[11.5px] text-text-secondary">No {noun.toLowerCase()}s yet.</p>}
      {items.map((item, index) => {
        const itemSelectedPrefix = `${field.path}.${index}.`;
        const itemSelected =
          selectedField === `${field.path}.${index}` ||
          (selectedField?.startsWith(itemSelectedPrefix) ?? false);
        return (
          <div
            key={index}
            className={`space-y-2 rounded-lg border p-2.5 ${
              itemSelected
                ? 'border-royal_purple/50 bg-royal_purple-soft/30'
                : 'border-border-subtle bg-ink-50/40'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-text-secondary">
                {noun} {index + 1}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => move(index, -1)}
                  disabled={index === 0}
                  aria-label={`Move ${noun} ${index + 1} up`}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border-subtle text-text-secondary hover:text-royal_purple disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer"
                >
                  <ChevronUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => move(index, 1)}
                  disabled={index === items.length - 1}
                  aria-label={`Move ${noun} ${index + 1} down`}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border-subtle text-text-secondary hover:text-royal_purple disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                <RemoveButton
                  label={`Remove ${noun} ${index + 1}`}
                  onClick={() => commit(items.filter((_, i) => i !== index))}
                />
              </div>
            </div>

            {(field.fields ?? []).map((sub) => {
              const fullPath = `${field.path}.${index}.${sub.path}`;
              const flatField: SiteFieldDef = { ...sub, path: fullPath };
              return (
                <div key={sub.path} data-field-path={fullPath}>
                  <MiniLabel>{sub.label}</MiniLabel>
                  <PrimitiveControl field={flatField} content={content} onUpdate={onUpdate} />
                </div>
              );
            })}
          </div>
        );
      })}

      {items.length < (field.maxItems ?? Number.MAX_SAFE_INTEGER) && (
        <AddButton onClick={() => commit([...items, blankItem(field)])}>
          Add {noun.toLowerCase()}
        </AddButton>
      )}
    </div>
  );
}

interface SiteFieldControlProps {
  field: SiteFieldDef;
  content: SiteContent;
  selectedField: string | null;
  onUpdate: SiteUpdateFn;
}

export function SiteFieldControl({
  field,
  content,
  selectedField,
  onUpdate,
}: SiteFieldControlProps) {
  const isSelected =
    selectedField === field.path ||
    (selectedField?.startsWith(`${field.path}.`) ?? false);

  let control: React.ReactNode;
  switch (field.kind) {
    case 'string-list':
      control = <StringListControl field={field} content={content} onUpdate={onUpdate} />;
      break;
    case 'link-list':
      control = <LinkListControl field={field} content={content} onUpdate={onUpdate} />;
      break;
    case 'object-list':
      control = (
        <ObjectListControl
          field={field}
          content={content}
          selectedField={selectedField}
          onUpdate={onUpdate}
        />
      );
      break;
    default:
      control = <PrimitiveControl field={field} content={content} onUpdate={onUpdate} />;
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
