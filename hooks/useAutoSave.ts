'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { clearDraft, hasDraft, writeDraft } from '@/lib/admin-drafts';

export type AutoSaveStatus = 'idle' | 'pending' | 'saving' | 'saved' | 'invalid' | 'error';

export interface UseAutoSaveOptions<T> {
  /** localStorage key used for the instant local backup. */
  storageKey: string;
  value: T;
  /** False while initial data is still loading. Once true, drafts auto-save. */
  enabled: boolean;
  save: (value: T) => Promise<void>;
  /** Optional validation; returning a string pauses autosave until fixed. */
  validate?: (value: T) => string | null;
  /** Debounce before writing to the backend. Local backup is immediate. */
  delayMs?: number;
}

export interface UseAutoSaveResult {
  status: AutoSaveStatus;
  error: string | null;
  lastSavedAt: number | null;
  saveNow: () => Promise<boolean>;
  cancelPending: () => void;
  waitForIdle: () => Promise<void>;
  /** Marks the current value as already saved (used after a manual save). */
  markSaved: (clearStoredDraft?: boolean) => void;
  clearStoredDraft: () => void;
}

/**
 * Debounced server autosave with an immediate localStorage backup.
 *
 * - Any change is written to localStorage synchronously before the debounce.
 * - After `delayMs`, the value is saved to the backend; only the latest value
 *   is written, and drafts are cleared when the server confirmed the latest.
 * - A restored localStorage draft (written before a refresh) is treated as
 *   unsaved work and pushed to the backend automatically.
 */
export function useAutoSave<T>({
  storageKey,
  value,
  enabled,
  save,
  validate,
  delayMs = 900,
}: UseAutoSaveOptions<T>): UseAutoSaveResult {
  const [initialized, setInitialized] = useState(false);
  const [status, setStatus] = useState<AutoSaveStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);

  const latestRef = useRef(value);
  latestRef.current = value;
  const saveRef = useRef(save);
  saveRef.current = save;
  const validateRef = useRef(validate);
  validateRef.current = validate;
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const storageKeyRef = useRef(storageKey);
  storageKeyRef.current = storageKey;

  const baselineRef = useRef<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightRef = useRef<Promise<boolean> | null>(null);
  const mountedRef = useRef(true);
  const saveNowRef = useRef<() => Promise<boolean>>(async () => false);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // Capture the starting baseline once the editor has finished loading.
  // If a local draft survived a reload/refresh, treat it as pending work so
  // the restored contents are pushed to the backend automatically.
  useEffect(() => {
    if (!enabled || initialized) return;
    baselineRef.current = hasDraft(storageKey) ? '__pending_draft__' : JSON.stringify(value);
    setInitialized(true);
  }, [enabled, initialized, storageKey, value]);

  const runSave = useCallback(async (): Promise<boolean> => {
    if (!enabledRef.current || baselineRef.current === null) return true;

    const valueToSave = latestRef.current;
    const serialized = JSON.stringify(valueToSave);
    if (serialized === baselineRef.current) return true;

    const validationError = validateRef.current?.(valueToSave) ?? null;
    if (validationError) {
      if (mountedRef.current) {
        setError(validationError);
        setStatus('invalid');
      }
      return false;
    }

    if (mountedRef.current) {
      setError(null);
      setStatus('saving');
    }

    try {
      await saveRef.current(valueToSave);
      baselineRef.current = serialized;
      if (mountedRef.current) setLastSavedAt(Date.now());

      const latestSerialized = JSON.stringify(latestRef.current);
      if (latestSerialized === serialized) {
        clearDraft(storageKeyRef.current);
        if (mountedRef.current) {
          setStatus('saved');
          setError(null);
        }
      } else {
        // Newer edits arrived while saving: keep their draft and save next.
        writeDraft(storageKeyRef.current, latestRef.current);
        if (mountedRef.current) setStatus('pending');
      }
      return true;
    } catch (err) {
      if (mountedRef.current) {
        setStatus('error');
        setError(err instanceof Error ? err.message : 'Could not save changes.');
      }
      return false;
    }
  }, []);

  // On unmount (tab switch / navigation / reload), clear the debounce timer
  // but still push any pending edit to the backend so leaving an editor does
  // not strand unsaved work in localStorage only. Local draft remains as the
  // safety net if this background flush fails or the browser closes.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimer();
      if (!enabledRef.current || baselineRef.current === null) return;
      if (JSON.stringify(latestRef.current) === baselineRef.current) return;
      void (async () => {
        while (inFlightRef.current) {
          try {
            await inFlightRef.current;
          } catch {
            // The active save handles its own errors.
          }
        }
        await runSave();
      })();
    };
  }, [clearTimer, runSave]);

  const saveNow = useCallback(async (): Promise<boolean> => {
    // Never run overlapping saves; wait for an active one to settle first.
    while (inFlightRef.current) {
      await inFlightRef.current;
    }
    clearTimer();
    if (!enabledRef.current || baselineRef.current === null) return true;

    const job = (async () => {
      const ok = await runSave();
      // If newer edits arrived while saving, queue one follow-up save.
      if (enabledRef.current && baselineRef.current !== null) {
        const latestSerialized = JSON.stringify(latestRef.current);
        if (latestSerialized !== baselineRef.current) {
          const latestError = validateRef.current?.(latestRef.current) ?? null;
          if (latestError) {
            if (mountedRef.current) {
              setError(latestError);
              setStatus('invalid');
            }
          } else if (mountedRef.current && !timerRef.current) {
            setStatus('pending');
            timerRef.current = setTimeout(() => {
              timerRef.current = null;
              void saveNowRef.current();
            }, 0);
          }
        }
      }
      return ok;
    })();

    inFlightRef.current = job;
    try {
      return await job;
    } finally {
      if (inFlightRef.current === job) inFlightRef.current = null;
    }
  }, [clearTimer, runSave]);

  saveNowRef.current = saveNow;

  // Mirror every edit locally right away, then schedule the backend save.
  useEffect(() => {
    if (!enabled || !initialized) return;
    const serialized = JSON.stringify(value);

    if (serialized === baselineRef.current) {
      if (!timerRef.current && !inFlightRef.current) clearDraft(storageKey);
      return;
    }

    writeDraft(storageKey, value);

    const validationError = validateRef.current?.(value) ?? null;
    if (validationError) {
      clearTimer();
      setError(validationError);
      setStatus('invalid');
      return;
    }

    setError(null);
    setStatus((prev) => (prev === 'saving' ? prev : 'pending'));
    clearTimer();
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      void saveNowRef.current();
    }, delayMs);

    return () => {
      // Cleanup runs before the next effect, cancelling the stale debounce.
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [clearTimer, delayMs, enabled, initialized, storageKey, value]);

  const cancelPending = useCallback(() => {
    clearTimer();
  }, [clearTimer]);

  const waitForIdle = useCallback(async () => {
    while (inFlightRef.current) {
      await inFlightRef.current;
    }
  }, []);

  const markSaved = useCallback(
    (clearStoredDraft = true) => {
      clearTimer();
      baselineRef.current = JSON.stringify(latestRef.current);
      if (clearStoredDraft) clearDraft(storageKeyRef.current);
      setStatus('saved');
      setError(null);
      setLastSavedAt(Date.now());
    },
    [clearTimer]
  );

  const clearStoredDraft = useCallback(() => {
    clearDraft(storageKeyRef.current);
  }, []);

  return {
    status,
    error,
    lastSavedAt,
    saveNow,
    cancelPending,
    waitForIdle,
    markSaved,
    clearStoredDraft,
  };
}
