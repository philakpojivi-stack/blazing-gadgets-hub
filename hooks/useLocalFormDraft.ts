'use client';

import { useCallback, useEffect, useRef } from 'react';
import { clearDraft, readDraft, writeDraft } from '@/lib/admin-drafts';

export interface UseLocalFormDraftOptions<T> {
  /** localStorage key for this form, or null when no draft should be kept. */
  storageKey: string | null;
  /** Current form value. */
  value: T;
  /** Applies a stored draft to the form state. Called once per key when a draft exists. */
  onRestore: (draft: T) => void;
  /** Only hydrate and persist while true (e.g. a modal is open or data finished loading). */
  enabled?: boolean;
  /** Returns true when the form is blank/default, so no draft needs to be stored. */
  isBlank?: (value: T) => boolean;
}

export interface UseLocalFormDraftResult {
  /** Removes the stored draft for the current key (use after a confirmed save or explicit cancel). */
  clearStoredDraft: () => void;
}

/**
 * Keeps an admin form's in-progress values in localStorage so a browser refresh,
 * crash, tab switch or accidental modal close never loses typed data.
 *
 * - The stored draft is applied once per storage key whenever the form becomes active.
 * - After hydration, every change is written synchronously (no debounce) so an
 *   immediate refresh still restores the latest keystrokes.
 * - Blank forms clear their draft instead of storing empty objects.
 */
export function useLocalFormDraft<T>({
  storageKey,
  value,
  onRestore,
  enabled = true,
  isBlank,
}: UseLocalFormDraftOptions<T>): UseLocalFormDraftResult {
  const valueRef = useRef(value);
  valueRef.current = value;
  const onRestoreRef = useRef(onRestore);
  onRestoreRef.current = onRestore;
  const isBlankRef = useRef(isBlank);
  isBlankRef.current = isBlank;

  const hydratedKeyRef = useRef<string | null>(null);
  // Snapshot of the value at hydration. The write effect skips it so defaults
  // never overwrite a stored draft before onRestore's state update renders.
  const skipValueRef = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled || !storageKey) {
      hydratedKeyRef.current = null;
      skipValueRef.current = null;
      return;
    }

    hydratedKeyRef.current = storageKey;
    skipValueRef.current = JSON.stringify(valueRef.current);

    const draft = readDraft<T>(storageKey);
    if (draft !== null && draft !== undefined) {
      onRestoreRef.current(draft);
    }
  }, [enabled, storageKey]);

  useEffect(() => {
    if (!enabled || !storageKey || hydratedKeyRef.current !== storageKey) return;

    const serialized = JSON.stringify(value);
    if (skipValueRef.current !== null) {
      if (serialized === skipValueRef.current) return;
      skipValueRef.current = null;
    }

    const blank = isBlankRef.current?.(value) ?? false;
    if (blank) clearDraft(storageKey);
    else writeDraft(storageKey, value);
  }, [enabled, storageKey, value]);

  const clearStoredDraft = useCallback(() => {
    if (storageKey) clearDraft(storageKey);
  }, [storageKey]);

  return { clearStoredDraft };
}
