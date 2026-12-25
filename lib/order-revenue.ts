import type { RevenueStatus } from '@/types';

export const REVENUE_STATUSES: RevenueStatus[] = [
  'test',
  'in_progress',
  'confirmed_revenue',
  'returned',
  'successful',
];

export type RevenueBucket = 'excluded' | 'pending' | 'actual';

export const REVENUE_STATUS_META: Record<
  RevenueStatus,
  {
    label: string;
    bucket: RevenueBucket;
    bucketLabel: string;
    description: string;
    badgeClassName: string;
    selectClassName: string;
  }
> = {
  test: {
    label: 'Test',
    bucket: 'excluded',
    bucketLabel: 'Excluded from revenue',
    description: 'Test or prospect order. It is excluded from pending and actual revenue.',
    badgeClassName: 'bg-neutral-100 text-neutral-700 border-neutral-200',
    selectClassName: 'border-neutral-300 bg-neutral-50 text-neutral-700',
  },
  in_progress: {
    label: 'In Progress',
    bucket: 'pending',
    bucketLabel: 'Pending revenue',
    description: 'The sale is still being worked on and stays in pending revenue.',
    badgeClassName: 'bg-amber-50 text-amber-800 border-amber-200',
    selectClassName: 'border-amber-300 bg-amber-50 text-amber-900',
  },
  confirmed_revenue: {
    label: 'Confirmed Revenue',
    bucket: 'actual',
    bucketLabel: 'Actual revenue',
    description: 'Payment has been confirmed. This order now counts as actual revenue.',
    badgeClassName: 'bg-sky-50 text-sky-700 border-sky-200',
    selectClassName: 'border-sky-300 bg-sky-50 text-sky-900',
  },
  returned: {
    label: 'Returned',
    bucket: 'pending',
    bucketLabel: 'Back to pending revenue',
    description: 'The order was returned. It is removed from actual revenue and moved back to pending.',
    badgeClassName: 'bg-rose-50 text-rose-700 border-rose-200',
    selectClassName: 'border-rose-300 bg-rose-50 text-rose-900',
  },
  successful: {
    label: 'Successful',
    bucket: 'actual',
    bucketLabel: 'Actual revenue',
    description: 'The sale is successful and closed. This order counts as actual revenue.',
    badgeClassName: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    selectClassName: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  },
};

export function isRevenueStatus(value: unknown): value is RevenueStatus {
  return typeof value === 'string' && (REVENUE_STATUSES as string[]).includes(value);
}

/** Unknown/legacy values remain pending revenue until an admin classifies them. */
export function normalizeRevenueStatus(value: unknown): RevenueStatus {
  return isRevenueStatus(value) ? value : 'in_progress';
}

export function isActualRevenueStatus(value: unknown): boolean {
  return REVENUE_STATUS_META[normalizeRevenueStatus(value)].bucket === 'actual';
}

export function isPendingRevenueStatus(value: unknown): boolean {
  return REVENUE_STATUS_META[normalizeRevenueStatus(value)].bucket === 'pending';
}

export function revenueStatusLabel(value: unknown): string {
  return REVENUE_STATUS_META[normalizeRevenueStatus(value)].label;
}

export function revenueStatusDescription(value: unknown): string {
  return REVENUE_STATUS_META[normalizeRevenueStatus(value)].description;
}

export function revenueStatusBucketLabel(value: unknown): string {
  return REVENUE_STATUS_META[normalizeRevenueStatus(value)].bucketLabel;
}

export const PAYMENT_STATUS_BADGE: Record<string, { label: string; className: string }> = {
  paid: { label: 'Paid', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  pending: { label: 'Awaiting Payment', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  failed: { label: 'Failed', className: 'bg-red-50 text-red-700 border-red-200' },
  refunded: { label: 'Refunded', className: 'bg-neutral-100 text-neutral-700 border-neutral-200' },
  abandoned: { label: 'Abandoned', className: 'bg-neutral-100 text-neutral-700 border-neutral-200' },
};

export const FULFILLMENT_STATUS_OPTIONS = [
  'pending',
  'confirmed',
  'processing',
  'dispatched',
  'delivered',
  'cancelled',
  'returned',
] as const;

export const FULFILLMENT_STATUS_LABEL: Record<string, string> = {
  pending: 'Order Placed',
  confirmed: 'Confirmed',
  processing: 'Processing',
  dispatched: 'Dispatched',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  returned: 'Returned',
};

export const FULFILLMENT_STATUS_BADGE: Record<string, string> = {
  pending: 'bg-white text-text-secondary border-border-subtle',
  confirmed: 'bg-royal_purple-soft text-royal_purple border-royal_purple/20',
  processing: 'bg-royal_purple-soft text-royal_purple border-royal_purple/20',
  dispatched: 'bg-amber-50 text-amber-800 border-amber-200',
  delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  cancelled: 'bg-red-50 text-red-700 border-red-200',
  returned: 'bg-neutral-100 text-neutral-700 border-neutral-200',
};

export const PAYMENT_PROVIDER_LABEL: Record<string, string> = {
  paystack: 'Paystack',
  flutterwave: 'Flutterwave',
  bank_transfer: 'Bank Transfer',
  pay_on_delivery: 'Pay on Delivery',
  manual: 'Manual',
};

export function isGatewayProvider(provider: string | null | undefined): boolean {
  return provider === 'paystack' || provider === 'flutterwave';
}

/**
 * Paid orders are financial records, so they can only be removed after they
 * were cancelled or returned (and their stock effects reversed). Unpaid,
 * prospect and test orders can be deleted directly.
 */
export function isOrderDeletable(order: {
  payment_status?: string | null;
  fulfillment_status?: string | null;
}): boolean {
  return (
    order.payment_status !== 'paid' ||
    order.fulfillment_status === 'cancelled' ||
    order.fulfillment_status === 'returned'
  );
}
