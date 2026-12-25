'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Clock,
  Loader2,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { RevenueStatusSelect } from '@/components/admin/RevenueStatusSelect';
import { useToast } from '@/context/ToastContext';
import {
  FULFILLMENT_STATUS_BADGE,
  FULFILLMENT_STATUS_LABEL,
  isActualRevenueStatus,
  isOrderDeletable,
  isPendingRevenueStatus,
  normalizeRevenueStatus,
  PAYMENT_PROVIDER_LABEL,
  PAYMENT_STATUS_BADGE,
  REVENUE_STATUS_META,
  REVENUE_STATUSES,
} from '@/lib/order-revenue';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { RevenueStatus } from '@/types';

type RangeKey = '7d' | '30d' | '90d' | '1y';

interface DashboardOrder {
  id: string;
  order_number: string;
  email: string;
  total: number;
  subtotal: number;
  discount_amount: number;
  payment_status: string;
  fulfillment_status: string;
  revenue_status: RevenueStatus;
  payment_provider: string | null;
  payment_reference: string | null;
  shipping_address: { full_name?: string; phone?: string } | null;
  created_at: string;
}

interface DashboardProduct {
  id: string;
  title: string;
  price: number;
  sku: string | null;
  stock_quantity: number;
  track_inventory: boolean;
  cost_price: number | null;
}

interface DashboardOrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  title: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

interface RevenuePoint {
  date: string;
  revenue: number;
}

interface ChangeBadge {
  label: string;
  className: string;
}

interface KpiCard {
  label: string;
  value: number;
  prefix: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: ChangeBadge;
  note?: string;
  href?: string;
}

const RANGE_DAYS: Record<RangeKey, number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
  '1y': 365,
};

function getRangeStart(range: RangeKey, reference: Date): Date {
  if (range === '1y') {
    return new Date(reference.getFullYear(), reference.getMonth() - 11, 1);
  }
  const start = new Date(reference);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (RANGE_DAYS[range] - 1));
  return start;
}

function getPreviousRange(range: RangeKey, currentStart: Date) {
  const end = new Date(currentStart);
  const start = new Date(currentStart);
  if (range === '1y') {
    start.setFullYear(start.getFullYear() - 1);
  } else {
    start.setDate(start.getDate() - RANGE_DAYS[range]);
  }
  return { start, end };
}

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

function buildRevenueSeries(range: RangeKey, orders: DashboardOrder[]): RevenuePoint[] {
  const now = new Date();
  const start = getRangeStart(range, now);
  const actualOrders = orders.filter((o) => isActualRevenueStatus(o.revenue_status));

  if (range === '1y') {
    const buckets = new Map<string, RevenuePoint>();
    for (let i = 11; i >= 0; i--) {
      const month = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
      buckets.set(key, {
        date: month.toLocaleDateString('en-US', { month: 'short' }),
        revenue: 0,
      });
    }

    actualOrders.forEach((order) => {
      const date = new Date(order.created_at);
      if (date < start || date > now) return;
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const bucket = buckets.get(key);
      if (bucket) bucket.revenue += order.total;
    });

    return Array.from(buckets.values());
  }

  const buckets = new Map<string, RevenuePoint>();
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  const cursor = new Date(start);
  while (cursor <= end) {
    buckets.set(localDateKey(cursor), {
      date: cursor.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      revenue: 0,
    });
    cursor.setDate(cursor.getDate() + 1);
  }

  actualOrders.forEach((order) => {
    const date = new Date(order.created_at);
    const bucket = buckets.get(localDateKey(date));
    if (bucket) bucket.revenue += order.total;
  });

  return Array.from(buckets.values());
}

function formatChange(current: number, previous: number): ChangeBadge {
  if (previous === 0 && current === 0) {
    return { label: '0%', className: 'text-text-secondary bg-background-secondary' };
  }
  if (previous === 0) {
    return { label: 'New', className: 'text-success bg-success/10' };
  }
  const pct = ((current - previous) / previous) * 100;
  return {
    label: `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`,
    className:
      pct >= 0 ? 'text-success bg-success/10' : 'text-destructive bg-destructive/10',
  };
}

function AnimatedCounter({ target, prefix = '' }: { target: number; prefix?: string }) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setVal(target);
      return;
    }
    let frame = 0;
    const start = Date.now();
    const duration = 700;
    const tick = () => {
      const progress = Math.min(1, (Date.now() - start) / duration);
      setVal(target * progress);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  const sign = target < 0 ? '-' : '';
  return (
    <span>
      {sign}
      {prefix}
      {Math.round(Math.abs(val)).toLocaleString()}
    </span>
  );
}

export default function AdminDashboardPage() {
  const { showToast } = useToast();
  const [range, setRange] = useState<RangeKey>('30d');
  const [orders, setOrders] = useState<DashboardOrder[]>([]);
  const [products, setProducts] = useState<DashboardProduct[]>([]);
  const [orderItems, setOrderItems] = useState<DashboardOrderItem[]>([]);
  const [orderItemCosts, setOrderItemCosts] = useState<Record<string, number>>({});
  const [customerCount, setCustomerCount] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [revenueBusyId, setRevenueBusyId] = useState<string | null>(null);
  const [deleteBusyId, setDeleteBusyId] = useState<string | null>(null);
  const [revenueFilter, setRevenueFilter] = useState<'all' | RevenueStatus>('all');

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    let active = true;
    const supabase = createClient();

    const loadDashboard = async () => {
      setLoading(true);
      const [
        ordersResult,
        productsResult,
        productCostsResult,
        customersResult,
        itemsResult,
        itemCostsResult,
      ] = await Promise.all([
        supabase
          .from('orders')
          .select(
            'id, order_number, email, total, subtotal, discount_amount, payment_status, fulfillment_status, revenue_status, payment_provider, payment_reference, shipping_address, created_at'
          )
          .order('created_at', { ascending: false }),
        supabase
          .from('products')
          .select('id, title, price, sku, stock_quantity, track_inventory'),
        supabase.from('product_costs').select('product_id, cost_price'),
        supabase
          .from('profiles')
          .select('id', { count: 'exact', head: true })
          .eq('role', 'customer'),
        supabase
          .from('order_items')
          .select('id, order_id, product_id, title, quantity, unit_price, line_total'),
        supabase.from('order_item_costs').select('order_item_id, cost_price'),
      ]);

      if (!active) return;

      const errors = [
        ordersResult.error,
        productsResult.error,
        productCostsResult.error,
        customersResult.error,
        itemsResult.error,
        itemCostsResult.error,
      ].filter(Boolean);
      setLoadError(
        errors.length > 0
          ? 'Could not load all live dashboard data. Showing the records that were available.'
          : null
      );

      setOrders(
        ((ordersResult.data ?? []) as Array<Record<string, unknown>>).map((row) => ({
          id: String(row.id),
          order_number: String(row.order_number || ''),
          email: String(row.email || ''),
          total: Number(row.total) || 0,
          subtotal: Number(row.subtotal) || 0,
          discount_amount: Number(row.discount_amount) || 0,
          payment_status: String(row.payment_status || 'pending'),
          fulfillment_status: String(row.fulfillment_status || 'pending'),
          revenue_status: normalizeRevenueStatus(row.revenue_status),
          payment_provider: row.payment_provider ? String(row.payment_provider) : null,
          payment_reference: row.payment_reference ? String(row.payment_reference) : null,
          shipping_address: (row.shipping_address ?? null) as DashboardOrder['shipping_address'],
          created_at: String(row.created_at || ''),
        }))
      );

      const productCostMap = new Map<string, number>();
      for (const row of (productCostsResult.data ?? []) as Array<Record<string, unknown>>) {
        const cost = Number(row.cost_price);
        if (Number.isFinite(cost)) {
          productCostMap.set(String(row.product_id), cost);
        }
      }

      setProducts(
        ((productsResult.data ?? []) as Array<Record<string, unknown>>).map((row) => {
          const id = String(row.id);
          return {
            id,
            title: String(row.title || ''),
            price: Number(row.price) || 0,
            sku: row.sku ? String(row.sku) : null,
            stock_quantity: Number(row.stock_quantity) || 0,
            track_inventory: Boolean(row.track_inventory),
            cost_price: productCostMap.has(id) ? productCostMap.get(id)! : null,
          };
        })
      );

      setCustomerCount(customersResult.count ?? 0);

      setOrderItems(
        ((itemsResult.data ?? []) as Array<Record<string, unknown>>).map((row) => ({
          id: String(row.id),
          order_id: String(row.order_id),
          product_id: row.product_id ? String(row.product_id) : null,
          title: String(row.title || ''),
          quantity: Number(row.quantity) || 0,
          unit_price: Number(row.unit_price) || 0,
          line_total: Number(row.line_total) || 0,
        }))
      );

      const itemCostMap: Record<string, number> = {};
      for (const row of (itemCostsResult.data ?? []) as Array<Record<string, unknown>>) {
        const cost = Number(row.cost_price);
        if (Number.isFinite(cost)) {
          itemCostMap[String(row.order_item_id)] = cost;
        }
      }
      setOrderItemCosts(itemCostMap);
      setLoading(false);
    };

    void loadDashboard();

    return () => {
      active = false;
    };
    // Dashboard data is loaded once on mount; revenue/order changes update local state directly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pendingOrders = useMemo(
    () =>
      orders
        .filter((order) => isPendingRevenueStatus(order.revenue_status))
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1)),
    [orders]
  );

  const pendingRevenue = useMemo(
    () => pendingOrders.reduce((sum, order) => sum + order.total, 0),
    [pendingOrders]
  );

  const filteredRevenueOrders = useMemo(
    () =>
      orders.filter(
        (order) =>
          revenueFilter === 'all' ||
          normalizeRevenueStatus(order.revenue_status) === revenueFilter
      ),
    [orders, revenueFilter]
  );

  const revenueCounts = useMemo(() => {
    const counts: Record<RevenueStatus, number> = {
      test: 0,
      in_progress: 0,
      confirmed_revenue: 0,
      returned: 0,
      successful: 0,
    };
    orders.forEach((order) => {
      counts[normalizeRevenueStatus(order.revenue_status)] += 1;
    });
    return counts;
  }, [orders]);

  const dashboard = useMemo(() => {
    const now = new Date();
    const start = getRangeStart(range, now);
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    const previous = getPreviousRange(range, start);

    const nonTestOrders = orders.filter(
      (order) => normalizeRevenueStatus(order.revenue_status) !== 'test'
    );
    const currentOrders = nonTestOrders.filter((order) => {
      const date = new Date(order.created_at);
      return date >= start && date <= end;
    });
    const previousOrders = nonTestOrders.filter((order) => {
      const date = new Date(order.created_at);
      return date >= previous.start && date < previous.end;
    });

    const actualCurrent = currentOrders.filter((order) =>
      isActualRevenueStatus(order.revenue_status)
    );
    const actualPrevious = previousOrders.filter((order) =>
      isActualRevenueStatus(order.revenue_status)
    );

    const actualRevenue = actualCurrent.reduce((sum, order) => sum + order.total, 0);
    const previousActualRevenue = actualPrevious.reduce((sum, order) => sum + order.total, 0);
    const orderCount = currentOrders.length;
    const previousOrderCount = previousOrders.length;
    const avgOrderValue = actualCurrent.length > 0 ? actualRevenue / actualCurrent.length : 0;
    const previousAvgOrderValue =
      actualPrevious.length > 0 ? previousActualRevenue / actualPrevious.length : 0;

    const actualCurrentIds = new Set(actualCurrent.map((order) => order.id));
    const productCostById = new Map(products.map((product) => [product.id, product.cost_price]));
    const unitsByProduct = new Map<string, number>();
    let cogs = 0;
    let missingCostUnits = 0;
    const missingCostTitles = new Set<string>();

    orderItems.forEach((item) => {
      if (!actualCurrentIds.has(item.order_id)) return;
      const qty = Math.max(0, Number(item.quantity) || 0);
      if (qty === 0) return;

      unitsByProduct.set(item.title, (unitsByProduct.get(item.title) ?? 0) + qty);

      const snapshotCost = orderItemCosts[item.id];
      const fallbackCost = item.product_id ? productCostById.get(item.product_id) : null;
      const cost =
        typeof snapshotCost === 'number'
          ? snapshotCost
          : typeof fallbackCost === 'number'
            ? fallbackCost
            : null;
      if (cost === null || !Number.isFinite(cost)) {
        missingCostUnits += qty;
        missingCostTitles.add(item.title);
      } else {
        cogs += cost * qty;
      }
    });

    const productRevenue = actualCurrent.reduce(
      (sum, order) => sum + Math.max(0, order.subtotal - order.discount_amount),
      0
    );
    const profit = productRevenue - cogs;
    const margin = productRevenue > 0 ? (profit / productRevenue) * 100 : 0;
    const missingCostProducts = products.filter(
      (product) =>
        product.cost_price === null ||
        product.cost_price === undefined ||
        !Number.isFinite(product.cost_price)
    ).length;

    const topProducts = Array.from(unitsByProduct.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, units]) => ({
        name: name.split(' ').slice(0, 2).join(' '),
        units,
      }));

    const lowStockProducts = products.filter(
      (product) => product.track_inventory && product.stock_quantity < 10
    );

    return {
      actualRevenue,
      previousActualRevenue,
      productRevenue,
      cogs,
      profit,
      margin,
      missingCostUnits,
      missingCostTitles: Array.from(missingCostTitles).slice(0, 3),
      missingCostProducts,
      orderCount,
      previousOrderCount,
      avgOrderValue,
      previousAvgOrderValue,
      revenueSeries: buildRevenueSeries(range, orders),
      topProducts,
      lowStockProducts,
      totalProducts: products.length,
    };
  }, [orders, products, orderItems, orderItemCosts, range]);

  const handleRevenueStatusChange = async (order: DashboardOrder, nextStatus: RevenueStatus) => {
    if (normalizeRevenueStatus(order.revenue_status) === nextStatus) return;
    setActionError(null);
    setRevenueBusyId(order.id);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'set_revenue_status', revenueStatus: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          typeof data.error === 'string' ? data.error : 'Could not update revenue category.'
        );
      }
      setOrders((prev) =>
        prev.map((row) =>
          row.id === order.id ? { ...row, revenue_status: nextStatus } : row
        )
      );
      showToast(
        `${order.order_number} marked as ${REVENUE_STATUS_META[nextStatus].label} (${REVENUE_STATUS_META[nextStatus].bucketLabel}).`,
        'success'
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not update revenue category.';
      setActionError(message);
      showToast(message, 'error');
    } finally {
      setRevenueBusyId(null);
    }
  };

  const handleDeleteRevenueOrder = async (order: DashboardOrder) => {
    const ok = window.confirm(
      `Delete ${order.order_number} (${formatCurrency(order.total)}) permanently? This removes the order, its payment records and timeline. Use this for prospect/test orders that never became a closed sale.`
    );
    if (!ok) return;
    setActionError(null);
    setDeleteBusyId(order.id);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(typeof data.error === 'string' ? data.error : 'Could not delete order.');
      }
      setOrders((prev) => prev.filter((row) => row.id !== order.id));
      showToast(`Deleted order ${order.order_number}.`, 'info');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not delete order.';
      setActionError(message);
      showToast(message, 'error');
    } finally {
      setDeleteBusyId(null);
    }
  };

  const profitBadge: ChangeBadge =
    dashboard.missingCostUnits > 0
      ? { label: 'Costs incomplete', className: 'text-amber-800 bg-amber-50' }
      : dashboard.productRevenue <= 0
        ? { label: 'No actual revenue', className: 'text-text-secondary bg-background-secondary' }
        : {
            label: `${dashboard.margin.toFixed(1)}% margin`,
            className:
              dashboard.profit >= 0
                ? 'text-success bg-success/10'
                : 'text-destructive bg-destructive/10',
          };

  const profitNote =
    dashboard.missingCostUnits > 0
      ? `${dashboard.missingCostUnits} sold unit${dashboard.missingCostUnits === 1 ? '' : 's'} missing cost price${
          dashboard.missingCostTitles.length > 0
            ? ` (${dashboard.missingCostTitles.join(', ')})`
            : ''
        }. Profit is understated.`
      : dashboard.productRevenue > 0
        ? `Product revenue ${formatCurrency(dashboard.productRevenue)} minus COGS ${formatCurrency(
            dashboard.cogs
          )}.`
        : dashboard.missingCostProducts > 0
          ? `Set cost prices for ${dashboard.missingCostProducts} product${
              dashboard.missingCostProducts === 1 ? '' : 's'
            } to track profit on future sales.`
          : 'Profit is calculated from actual revenue orders in this range.';

  const kpis: KpiCard[] = [
    {
      label: 'Actual Revenue',
      value: dashboard.actualRevenue,
      prefix: '\u20A6',
      icon: BadgeCheck,
      badge: formatChange(dashboard.actualRevenue, dashboard.previousActualRevenue),
      note: 'Confirmed Revenue and Successful orders in the selected range.',
    },
    {
      label: 'Pending Revenue',
      value: pendingRevenue,
      prefix: '\u20A6',
      icon: Clock,
      badge:
        pendingOrders.length > 0
          ? {
              label: `${pendingOrders.length} pending`,
              className: 'text-amber-800 bg-amber-50',
            }
          : { label: 'All clear', className: 'text-success bg-success/10' },
      note:
        pendingOrders.length > 0
          ? 'In Progress and Returned orders waiting to close or be re-confirmed.'
          : 'No orders waiting in the pending revenue pipeline.',
      href: '#revenue-pipeline',
    },
    {
      label: 'Gross Profit',
      value: dashboard.profit,
      prefix: '\u20A6',
      icon: TrendingUp,
      badge: profitBadge,
      note: profitNote,
    },
    {
      label: 'Total Orders',
      value: dashboard.orderCount,
      prefix: '',
      icon: ShoppingBag,
      badge: formatChange(dashboard.orderCount, dashboard.previousOrderCount),
      note: 'Non-test orders placed in the selected range.',
    },
    {
      label: 'Avg Order Value',
      value: Math.round(dashboard.avgOrderValue),
      prefix: '\u20A6',
      icon: Wallet,
      badge: formatChange(dashboard.avgOrderValue, dashboard.previousAvgOrderValue),
      note: 'Actual revenue orders only.',
    },
    {
      label: 'Total Customers',
      value: customerCount,
      prefix: '',
      icon: Users,
      note: 'Registered customer accounts.',
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] text-text-primary">Dashboard</h1>
          <p className="text-[14px] text-text-secondary">
            Storefront performance, pending revenue, profit, inventory health and recent orders.
          </p>
        </div>
        <div className="flex items-center gap-1 bg-white border border-border-subtle rounded-lg p-1">
          {(['7d', '30d', '90d', '1y'] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`px-3 py-1.5 rounded-md text-[12px] font-medium uppercase cursor-pointer transition-colors ${
                range === r
                  ? 'bg-royal_purple text-white'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {loadError && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 text-[13px] text-amber-900">
          {loadError}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-white rounded-xl border border-border-subtle shadow-card p-6 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] text-text-secondary font-medium">{kpi.label}</span>
                <div className="w-9 h-9 rounded-lg bg-royal_purple/10 text-royal_purple flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-display text-[28px] xl:text-[30px] text-text-primary whitespace-nowrap">
                  <AnimatedCounter target={kpi.value} prefix={kpi.prefix} />
                </p>
                {kpi.badge && (
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${kpi.badge.className}`}
                  >
                    {kpi.badge.label}
                  </span>
                )}
              </div>
              {kpi.note && (
                <p className="text-[12px] text-text-secondary leading-relaxed">{kpi.note}</p>
              )}
              {kpi.href && (
                <a
                  href={kpi.href}
                  className="text-[12px] font-semibold text-royal_purple hover:underline"
                >
                  Review &amp; confirm &rarr;
                </a>
              )}
            </div>
          );
        })}
      </div>

      {/* Revenue Pipeline */}
      <div
        id="revenue-pipeline"
        className="scroll-mt-24 bg-white rounded-xl border border-border-subtle shadow-card p-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3 mb-5">
          <div>
            <h2 className="font-display text-[20px] text-text-primary flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-600" />
              Revenue Follow-up
            </h2>
            <p className="text-[13px] text-text-secondary mt-1 max-w-3xl leading-relaxed">
              Classify every order here. <strong>Confirmed Revenue</strong> and{' '}
              <strong>Successful</strong> count as actual revenue. <strong>In Progress</strong> and{' '}
              <strong>Returned</strong> stay in pending revenue, and <strong>Test</strong> is
              excluded. This is the same record used in Orders &amp; Payments, so changes flow
              across every admin view.
            </p>
          </div>
          <Link
            href="/admin/orders"
            className="text-[13px] font-semibold text-royal_purple hover:underline whitespace-nowrap shrink-0"
          >
            Orders &amp; Payments &rarr;
          </Link>
        </div>

        {actionError && (
          <div
            role="alert"
            className="mb-4 rounded-xl bg-red-50 border border-red-200 p-3 text-[13px] text-red-700"
          >
            {actionError}
          </div>
        )}

        {loading ? (
          <p className="text-[14px] text-text-secondary">Loading revenue records...</p>
        ) : orders.length === 0 ? (
          <div className="rounded-xl bg-background-lavender/70 border border-border-subtle p-5 flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-success shrink-0" />
            <div>
              <p className="font-semibold text-[14px] text-text-primary">No orders yet</p>
              <p className="text-[13px] text-text-secondary">
                New orders will appear here as pending revenue until you classify them.
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div className="flex flex-wrap gap-2">
                {REVENUE_STATUSES.map((status) => (
                  <span
                    key={status}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold ${REVENUE_STATUS_META[status].badgeClassName}`}
                  >
                    {REVENUE_STATUS_META[status].label}: {revenueCounts[status]}
                  </span>
                ))}
              </div>
              <select
                value={revenueFilter}
                onChange={(e) => setRevenueFilter(e.target.value as 'all' | RevenueStatus)}
                aria-label="Filter revenue records by category"
                className="h-9 px-3 rounded-lg border border-border-subtle text-[12.5px] bg-white text-text-primary"
              >
                <option value="all">All categories ({orders.length})</option>
                {REVENUE_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {REVENUE_STATUS_META[status].label} ({revenueCounts[status]})
                  </option>
                ))}
              </select>
            </div>

            {filteredRevenueOrders.length === 0 ? (
              <div className="rounded-xl bg-background-lavender/70 border border-border-subtle p-5 text-[13px] text-text-secondary">
                No orders in this category.
              </div>
            ) : (
              <div className="divide-y divide-border-subtle border border-border-subtle rounded-xl overflow-hidden">
                {filteredRevenueOrders.map((order) => {
                  const currentStatus = normalizeRevenueStatus(order.revenue_status);
                  const meta = REVENUE_STATUS_META[currentStatus];
                  const payBadge = PAYMENT_STATUS_BADGE[order.payment_status] || PAYMENT_STATUS_BADGE.pending;
                  const fulfillBadgeClass =
                    FULFILLMENT_STATUS_BADGE[order.fulfillment_status] ||
                    'bg-white text-text-secondary border-border-subtle';
                  const customerName = order.shipping_address?.full_name || 'Customer';
                  const providerName = order.payment_provider
                    ? PAYMENT_PROVIDER_LABEL[order.payment_provider] || order.payment_provider
                    : 'Manual';
                  const rowBusy = revenueBusyId === order.id;
                  const deleting = deleteBusyId === order.id;
                  const canDelete = isOrderDeletable(order);
                  return (
                    <div
                      key={order.id}
                      className="p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[14px] text-text-primary">
                            {order.order_number}
                          </span>
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full border text-[11px] font-semibold ${payBadge.className}`}
                          >
                            {payBadge.label}
                          </span>
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full border text-[11px] font-semibold ${fulfillBadgeClass}`}
                          >
                            {FULFILLMENT_STATUS_LABEL[order.fulfillment_status] || order.fulfillment_status}
                          </span>
                          <span className="text-[12px] text-text-secondary">
                            {formatDate(order.created_at)}
                          </span>
                        </div>
                        <p className="text-[13px] text-text-primary break-words">
                          {customerName}{' '}
                          <span className="text-text-secondary">&middot; {order.email}</span>
                        </p>
                        <p className="text-[12px] text-text-secondary break-words">
                          {providerName}
                          {order.payment_reference ? ` \u00B7 Ref ${order.payment_reference}` : ''}
                        </p>
                      </div>

                      <div className="flex flex-col sm:flex-row sm:items-center gap-3 xl:justify-end shrink-0">
                        <span className="font-display text-[18px] font-bold text-text-primary whitespace-nowrap">
                          {formatCurrency(order.total)}
                        </span>
                        <div className="flex flex-col gap-1">
                          <label
                            htmlFor={`revenue-status-${order.id}`}
                            className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-text-secondary"
                          >
                            Revenue category
                          </label>
                          <RevenueStatusSelect
                            id={`revenue-status-${order.id}`}
                            value={currentStatus}
                            onChange={(status) => void handleRevenueStatusChange(order, status)}
                            disabled={revenueBusyId !== null || deleteBusyId !== null}
                            ariaLabel={`Revenue category for ${order.order_number}`}
                          />
                          <span
                            className={`inline-flex self-start px-2 py-0.5 rounded-full border text-[10.5px] font-semibold ${meta.badgeClassName}`}
                          >
                            {meta.bucketLabel}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/admin/orders?order=${order.id}`}
                            className="inline-flex items-center h-9 px-3 rounded-lg border border-border-subtle bg-white text-[13px] font-semibold text-text-primary hover:border-royal_purple/40"
                          >
                            Review
                          </Link>
                          <button
                            type="button"
                            disabled={!canDelete || revenueBusyId !== null || deleteBusyId !== null}
                            onClick={() => void handleDeleteRevenueOrder(order)}
                            title={
                              canDelete
                                ? `Delete order ${order.order_number}`
                                : 'Paid active orders must be marked Returned or Cancelled before they can be deleted.'
                            }
                            aria-label={`Delete order ${order.order_number}`}
                            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-red-200 bg-white text-[13px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                          >
                            {deleting ? (
                              <Loader2 className="w-3.5 h-3.5 motion-safe:animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-xl border border-border-subtle shadow-card p-6">
          <h2 className="font-display text-[20px] text-text-primary">Actual Revenue ({range})</h2>
          <p className="text-[12px] text-text-secondary mb-6 mt-1">
            Confirmed Revenue and Successful orders only. Pending revenue is tracked separately
            above.
          </p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dashboard.revenueSeries}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#5B2E91" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#5B2E91" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E7E1F0" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} minTickGap={24} />
                <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#5B2E91"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#revGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-xl border border-border-subtle shadow-card p-6">
          <h2 className="font-display text-[20px] text-text-primary">Top Selling Products</h2>
          <p className="text-[12px] text-text-secondary mb-6 mt-1">Units from actual revenue orders.</p>
          {dashboard.topProducts.length === 0 ? (
            <div className="h-72 flex items-center justify-center text-[14px] text-text-secondary">
              No sales yet.
            </div>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dashboard.topProducts} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis type="number" tick={{ fontSize: 12 }} allowDecimals={false} />
                  <YAxis dataKey="name" type="category" width={110} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="units" fill="#5B2E91" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Low Stock Alerts */}
      <div className="bg-white rounded-xl border border-border-subtle shadow-card p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="font-display text-[20px] text-text-primary flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            Low Stock Alerts (&lt; 10 units)
          </h2>
          <Link href="/admin/products" className="text-[13px] text-royal_purple hover:underline">
            Manage Inventory &rarr;
          </Link>
        </div>

        {dashboard.totalProducts === 0 ? (
          <p className="text-[14px] text-text-secondary">No products in inventory yet.</p>
        ) : dashboard.lowStockProducts.length === 0 ? (
          <p className="text-[14px] text-text-secondary">All products are well stocked.</p>
        ) : (
          <div className="divide-y divide-border-subtle">
            {dashboard.lowStockProducts.map((product) => (
              <div
                key={product.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[14px]"
              >
                <div>
                  <p className="font-medium text-text-primary">{product.title}</p>
                  <p className="text-[12px] text-text-secondary">
                    SKU: {product.sku || '\u2014'}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span>{formatCurrency(product.price)}</span>
                  <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[12px] font-medium whitespace-nowrap">
                    {product.stock_quantity} left
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
