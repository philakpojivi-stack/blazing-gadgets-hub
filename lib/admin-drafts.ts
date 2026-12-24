/**
 * Local draft helpers shared by admin editors.
 *
 * Every edit is mirrored to localStorage immediately (wrapped with a timestamp)
 * so a refresh, tab crash or background auth event can never lose typed work.
 * Server autosave then persists the same value and clears the draft on success.
 */

interface DraftEnvelope<T> {
  savedAt: number;
  value: T;
}

export function readDraft<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (
      parsed &&
      typeof parsed === 'object' &&
      'value' in (parsed as Record<string, unknown>) &&
      'savedAt' in (parsed as Record<string, unknown>)
    ) {
      return (parsed as DraftEnvelope<T>).value;
    }
    // Legacy drafts (e.g. old product form) were stored as the raw value.
    return parsed as T;
  } catch {
    return null;
  }
}

export function writeDraft<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      key,
      JSON.stringify({ savedAt: Date.now(), value } satisfies DraftEnvelope<T>)
    );
  } catch {
    // Storage can be unavailable (private mode / quota). Autosave still runs.
  }
}

export function clearDraft(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors.
  }
}

export function hasDraft(key: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

/** Session-scoped state (e.g. which modal was open) that survives a refresh in this tab. */
export function readSession<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeSession<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Session storage can be unavailable; drafts still survive in localStorage.
  }
}

export function clearSession(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore storage errors.
  }
}
