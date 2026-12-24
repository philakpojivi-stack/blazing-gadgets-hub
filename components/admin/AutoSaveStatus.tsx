'use client';

import React from 'react';
import { AlertCircle, CheckCircle2, CloudUpload, Loader2, PencilLine } from 'lucide-react';
import type { AutoSaveStatus as Status } from '@/hooks/useAutoSave';

interface AutoSaveStatusProps {
  status: Status;
  error?: string | null;
  onRetry?: () => void;
  className?: string;
}

/**
 * Small inline autosave indicator shown next to manual Save buttons.
 * Purely informational: manual Save buttons keep working as before.
 */
export function AutoSaveStatus({ status, error, onRetry, className = '' }: AutoSaveStatusProps) {
  let tone = 'text-text-secondary';
  let icon: React.ReactNode = <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />;
  let label = 'Changes save automatically';

  if (status === 'pending') {
    tone = 'text-text-secondary';
    icon = <PencilLine className="w-3.5 h-3.5" aria-hidden="true" />;
    label = 'Unsaved changes — autosaving…';
  } else if (status === 'saving') {
    tone = 'text-royal_purple';
    icon = <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />;
    label = 'Saving changes…';
  } else if (status === 'saved') {
    tone = 'text-emerald-700';
    icon = <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />;
    label = 'All changes saved';
  } else if (status === 'invalid') {
    tone = 'text-amber-700';
    icon = <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />;
    label = error ? `Autosave paused: ${error}` : 'Autosave paused — check your changes';
  } else if (status === 'error') {
    tone = 'text-destructive';
    icon = <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />;
    label = error ? `Autosave failed: ${error}` : 'Autosave failed — changes kept locally';
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex flex-wrap items-center gap-1.5 text-[12px] font-medium ${tone} ${className}`}
    >
      {icon}
      <span>{label}</span>
      {onRetry && (status === 'error' || status === 'invalid') && (
        <button
          type="button"
          onClick={onRetry}
          className="ml-1 inline-flex items-center gap-1 rounded-md border border-current/25 px-2 py-0.5 text-[11.5px] font-semibold hover:bg-black/[0.04] cursor-pointer"
        >
          <CloudUpload className="w-3 h-3" aria-hidden="true" />
          Retry now
        </button>
      )}
    </div>
  );
}
