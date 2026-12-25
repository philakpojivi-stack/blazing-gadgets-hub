'use client';

import React from 'react';
import {
  REVENUE_STATUSES,
  REVENUE_STATUS_META,
  normalizeRevenueStatus,
} from '@/lib/order-revenue';
import type { RevenueStatus } from '@/types';

export function RevenueStatusSelect({
  value,
  onChange,
  disabled = false,
  ariaLabel,
  id,
  className = '',
}: {
  value: unknown;
  onChange: (value: RevenueStatus) => void;
  disabled?: boolean;
  ariaLabel?: string;
  id?: string;
  className?: string;
}) {
  const current = normalizeRevenueStatus(value);
  const meta = REVENUE_STATUS_META[current];
  return (
    <select
      id={id}
      value={current}
      disabled={disabled}
      aria-label={ariaLabel}
      title={meta.description}
      onChange={(e) => onChange(e.target.value as RevenueStatus)}
      className={`h-9 rounded-lg border px-2.5 text-[12.5px] font-semibold focus:outline-none focus:ring-2 focus:ring-royal_purple/30 disabled:cursor-not-allowed disabled:opacity-60 ${meta.selectClassName} ${className}`}
    >
      {REVENUE_STATUSES.map((status) => (
        <option key={status} value={status}>
          {REVENUE_STATUS_META[status].label}
        </option>
      ))}
    </select>
  );
}

export function RevenueStatusBadge({
  value,
  showBucket = false,
  className = '',
}: {
  value: unknown;
  showBucket?: boolean;
  className?: string;
}) {
  const current = normalizeRevenueStatus(value);
  const meta = REVENUE_STATUS_META[current];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold whitespace-nowrap ${meta.badgeClassName} ${className}`}
      title={meta.description}
    >
      {meta.label}
      {showBucket && (
        <span className="font-normal opacity-80">&middot; {meta.bucketLabel}</span>
      )}
    </span>
  );
}
