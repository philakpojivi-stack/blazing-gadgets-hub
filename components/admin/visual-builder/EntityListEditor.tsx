'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { useToast } from '@/context/ToastContext';
import type { HomepageEntityAction, HomepageEntityTable } from '@/lib/storefront-admin';

export interface EntityFieldConfig {
  key: string;
  label: string;
  type?: 'text' | 'textarea' | 'url' | 'number' | 'checkbox' | 'datetime';
  placeholder?: string;
  required?: boolean;
  min?: number;
  max?: number;
}

interface EntityListEditorProps<T extends { id: string }> {
  table: HomepageEntityTable;
  title: string;
  description?: string;
  items: T[];
  fields: EntityFieldConfig[];
  blankValues: Record<string, unknown>;
  summary: (item: T) => string;
  meta?: (item: T) => string;
  addLabel: string;
  emptyText: string;
  note?: string;
  onMutate: (
    table: HomepageEntityTable,
    action: HomepageEntityAction,
    id?: string | null,
    data?: Record<string, unknown>
  ) => Promise<unknown>;
  /** Row id to open automatically (e.g. after clicking that item on the canvas). */
  focusId?: string | null;
}

const inputClass =
  'w-full h-9 rounded-lg border border-border-subtle bg-white px-2.5 text-[12.5px] text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-royal_purple focus:ring-2 focus:ring-royal_purple/15';
const textareaClass =
  'w-full rounded-lg border border-border-subtle bg-white px-2.5 py-2 text-[12.5px] leading-relaxed text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-royal_purple focus:ring-2 focus:ring-royal_purple/15';
const labelClass =
  'block text-[10.5px] font-semibold uppercase tracking-[0.08em] text-text-secondary mb-1';

function isoToLocalInput(value: unknown): string {
  if (!value || typeof value !== 'string') return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

function localInputToIso(value: unknown): string | null {
  if (!value || typeof value !== 'string') return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function buildDraft<T extends { id: string }>(
  item: T | null,
  fields: EntityFieldConfig[],
  blankValues: Record<string, unknown>
): Record<string, unknown> {
  const draft: Record<string, unknown> = { ...blankValues };
  if (!item) {
    const sortOrder = blankValues.sort_order;
    if (typeof sortOrder === 'number') draft.sort_order = String(sortOrder);
    return draft;
  }
  const record = item as unknown as Record<string, unknown>;
  for (const field of fields) {
    const raw = record[field.key];
    if (field.type === 'datetime') {
      draft[field.key] = isoToLocalInput(raw);
    } else if (field.type === 'checkbox') {
      draft[field.key] = Boolean(raw);
    } else {
      draft[field.key] =
        raw === null || raw === undefined ? '' : field.type === 'number' ? String(raw) : String(raw);
    }
  }
  return draft;
}

/**
 * Reusable inline add/edit/delete list for homepage collection rows
 * (hero slides, promo banners, testimonials, social posts).
 */
export function EntityListEditor<T extends { id: string }>({
  table,
  title,
  description,
  items,
  fields,
  blankValues,
  summary,
  meta,
  addLabel,
  emptyText,
  note,
  onMutate,
  focusId,
}: EntityListEditorProps<T>) {
  const { showToast } = useToast();
  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  const [draft, setDraft] = useState<Record<string, unknown>>({ ...blankValues });
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const prevFocusRef = useRef<string | null>(null);

  const openEditor = useCallback(
    (item: T | null) => {
      setDraft(buildDraft(item, fields, blankValues));
      setEditingId(item ? item.id : 'new');
      setError(null);
      requestAnimationFrame(() => {
        formRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
    },
    [blankValues, fields]
  );

  // Canvas clicks select an entity; open its editor when the focus target changes.
  useEffect(() => {
    if (!focusId) {
      prevFocusRef.current = null;
      return;
    }
    if (prevFocusRef.current === focusId) return;
    prevFocusRef.current = focusId;
    const item = items.find((row) => row.id === focusId);
    if (item) openEditor(item);
  }, [focusId, items, openEditor]);

  const closeEditor = () => {
    setEditingId(null);
    setError(null);
    setDraft({ ...blankValues });
  };

  const handleSave = async () => {
    setError(null);
    const payload: Record<string, unknown> = {};
    for (const field of fields) {
      const raw = draft[field.key];
      if (field.type === 'checkbox') {
        payload[field.key] = Boolean(raw);
      } else if (field.type === 'number') {
        const num = raw === '' || raw === null || raw === undefined ? 0 : Number(raw);
        if (!Number.isFinite(num)) {
          setError(`${field.label} must be a number.`);
          return;
        }
        payload[field.key] = num;
      } else if (field.type === 'datetime') {
        payload[field.key] = localInputToIso(raw);
      } else {
        payload[field.key] = String(raw ?? '').trim();
      }
      if (field.required && field.type !== 'checkbox' && field.type !== 'datetime') {
        const value = payload[field.key];
        if (typeof value !== 'string' || value.length === 0) {
          setError(`${field.label} is required.`);
          return;
        }
      }
    }

    setSaving(true);
    try {
      const creating = editingId === 'new' || !editingId;
      await onMutate(table, creating ? 'create' : 'update', creating ? null : editingId, payload);
      showToast(creating ? 'Added and published' : 'Changes saved and published', 'success');
      closeEditor();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not save this item.';
      setError(message);
      showToast(message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: T) => {
    if (
      !window.confirm(
        'Delete this item? It will be removed from the live homepage immediately.'
      )
    ) {
      return;
    }
    setDeletingId(item.id);
    try {
      await onMutate(table, 'delete', item.id);
      showToast('Deleted from the live homepage', 'success');
      if (editingId === item.id) closeEditor();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete this item.', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="rounded-xl border border-border-subtle bg-white p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-[14.5px] font-bold text-text-primary">{title}</h3>
          {description && (
            <p className="mt-0.5 text-[11.5px] leading-snug text-text-secondary">{description}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => openEditor(null)}
          disabled={editingId === 'new'}
          className="shrink-0 inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-royal_purple text-white text-[11.5px] font-semibold hover:bg-royal_purple-hover disabled:opacity-50 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add
        </button>
      </div>

      {note && (
        <p className="mt-2.5 rounded-lg bg-royal_purple-soft px-2.5 py-2 text-[11.5px] leading-snug text-text-secondary">
          {note}
        </p>
      )}

      {editingId !== null && (
        <div
          ref={formRef}
          className="mt-3 rounded-xl border border-royal_purple/30 bg-royal_purple-soft/40 p-3"
        >
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-royal_purple">
              {editingId === 'new' ? addLabel : 'Edit item'}
            </span>
            <button
              type="button"
              onClick={closeEditor}
              aria-label="Close editor"
              className="p-1 rounded-md text-text-secondary hover:text-text-primary cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2.5">
            {fields.map((field) => {
              const value = draft[field.key];
              if (field.type === 'checkbox') {
                return (
                  <label
                    key={field.key}
                    className="flex items-center gap-2 text-[12.5px] font-medium text-text-primary cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(value)}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, [field.key]: e.target.checked }))
                      }
                      className="h-4 w-4 rounded border-border-subtle accent-royal_purple"
                    />
                    {field.label}
                  </label>
                );
              }
              return (
                <div key={field.key}>
                  <label className={labelClass}>
                    {field.label}
                    {field.required && <span className="text-destructive"> *</span>}
                  </label>
                  {field.type === 'textarea' ? (
                    <textarea
                      rows={3}
                      value={String(value ?? '')}
                      placeholder={field.placeholder}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      className={textareaClass}
                    />
                  ) : (
                    <input
                      type={
                        field.type === 'datetime'
                          ? 'datetime-local'
                          : field.type === 'number'
                            ? 'number'
                            : 'text'
                      }
                      min={field.min}
                      max={field.max}
                      value={String(value ?? '')}
                      placeholder={field.placeholder}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      className={inputClass}
                    />
                  )}
                </div>
              );
            })}
          </div>

          {error && (
            <p className="mt-2.5 rounded-lg bg-red-50 px-2.5 py-1.5 text-[11.5px] text-destructive">
              {error}
            </p>
          )}

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-royal_purple text-white text-[12px] font-semibold hover:bg-royal_purple-hover disabled:opacity-60 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              {saving ? 'Saving…' : 'Save & publish'}
            </button>
            <button
              type="button"
              onClick={closeEditor}
              className="h-8 px-3 rounded-lg border border-border-subtle bg-white text-[12px] font-medium text-text-secondary hover:text-text-primary cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <p className="mt-3 rounded-lg border border-dashed border-border-subtle px-3 py-3 text-[12px] text-text-secondary">
          {emptyText}
        </p>
      ) : (
        <div className="mt-3 space-y-1.5">
          {items.map((item) => {
            const active = editingId === item.id;
            return (
              <div
                key={item.id}
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 transition-colors ${
                  active
                    ? 'border-royal_purple bg-royal_purple-soft/60'
                    : 'border-border-subtle bg-white hover:border-royal_purple/40'
                }`}
              >
                <button
                  type="button"
                  onClick={() => openEditor(item)}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <span className="block truncate text-[12.5px] font-medium text-text-primary">
                    {summary(item)}
                  </span>
                  {meta && (
                    <span className="block truncate text-[10.5px] text-text-secondary">
                      {meta(item)}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => openEditor(item)}
                  aria-label="Edit item"
                  className="p-1.5 rounded-md text-text-secondary hover:text-royal_purple hover:bg-royal_purple-soft cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(item)}
                  disabled={deletingId === item.id}
                  aria-label="Delete item"
                  className="p-1.5 rounded-md text-text-secondary hover:text-destructive hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                >
                  {deletingId === item.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
