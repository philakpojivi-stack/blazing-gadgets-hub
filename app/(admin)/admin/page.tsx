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
import { AlertTriangle, ShoppingBag, TrendingUp, Users, Wallet } from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { formatCurrency } from '@/lib/utils';

type RangeKey = '7d' | '30d' | '90d' | '1y';

interface DashboardOrder {
  id: string;
  total: number;
  payment_status: string;
  fulfillment_status: string;
  created_at: string;
}

interface DashboardProduct {
  id: string;
  title: string;
  price: number;
  sku: string | null;
  stock_quantity: number;
  track_inventory: boolean;
}

interface DashboardOrderItem {
  order_id: string;
  title: string;
  quantity: number;
}

interface RevenuePoint {
  date: string;
  revenue: number;
}

interface ChangeBadge {
  label: string;
  className: string;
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
  const paidOrders = orders.filter((o) => o.payment_status === 'paid');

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

    paidOrders.forEach((order) => {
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

  paidOrders.forEach((order) => {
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
    const start = Date.now();
    const duration = 700;
    const tick = () => {
      const progress = Math.min(1, (Date.now() - start) / duration);
      setVal(Math.round(target * progress));
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [target]);
  return (
    <span>
      {prefix}
      {val.toLocaleString()}
    </span>
  );
}

export default function AdminDashboardPage() {
  const [range, setRange] = useState<RangeKey>('30d');
  const [orders, setOrders] = useState<DashboardOrder[]>([]);
  const [products, setProducts] = useState<DashboardProduct[]>([]);
  const [orderItems, setOrderItems] = useState<DashboardOrderItem[]>([]);
  const [customerCount, setCustomerCount] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    let active = true;
    const supabase = createClient();

    const loadDashboard = async () => {
      const [ordersResult, productsResult, customersResult, itemsResult] = await Promise.all([
        supabase
          .from('orders')
          .select('id, total, payment_status, fulfillment_status, created_at'),
        supabase
          .from('products')
          .select('id, title, price, sku, stock_quantity, track_inventory'),
        supabase
          .from('profiles')
          .select('id', { count: 'exact', head: true })
          .eq('role', 'customer'),
        supabase.from('order_items').select('order_id, title, quantity'),
      ]);

      if (!active) return;

      if (
        ordersResult.error ||
        productsResult.error ||
        customersResult.error ||
        itemsResult.error
      ) {
        setLoadError('Could not load live dashboard data. Showing zero values until it loads.');
      }

      setOrders(
        ((ordersResult.data ?? []) as Array<Record<string, unknown>>).map((row) => ({
          id: String(row.id),
          total: Number(row.total) || 0,
          payment_status: String(row.payment_status || 'pending'),
          fulfillment_status: String(row.fulfillment_status || 'pending'),
          created_at: String(row.created_at),
        }))
      );

      setProducts(
        ((productsResult.data ?? []) as Array<Record<string, unknown>>).map((row) => ({
          id: String(row.id),
          title: String(row.title || ''),
          price: Number(row.price) || 0,
          sku: row.sku ? String(row.sku) : null,
          stock_quantity: Number(row.stock_quantity) || 0,
          track_inventory: Boolean(row.track_inventory),
        }))
      );

      setCustomerCount(customersResult.count ?? 0);

      setOrderItems(
        ((itemsResult.data ?? []) as Array<Record<string, unknown>>).map((row) => ({
          order_id: String(row.order_id),
          title: String(row.title || ''),
          quantity: Number(row.quantity) || 0,
        }))
      );
    };

    void loadDashboard();

    return () => {
      active = false;
    };
  }, []);

  const dashboard = useMemo(() => {
    const now = new Date();
    const start = getRangeStart(range, now);
    const end = new Date(now);
    end.setHours(23, 59, 59, 999);
    const previous = getPreviousRange(range, start);

    const currentOrders = orders.filter((order) => {
      const date = new Date(order.created_at);
      return date >= start && date <= end;
    });
    const previousOrders = orders.filter((order) => {
      const date = new Date(order.created_at);
      return date >= previous.start && date < previous.end;
    });

    const paidCurrent = currentOrders.filter((order) => order.payment_status === 'paid');
    const paidPrevious = previousOrders.filter((order) => order.payment_status === 'paid');

    const revenue = paidCurrent.reduce((sum, order) => sum + order.total, 0);
    const previousRevenue = paidPrevious.reduce((sum, order) => sum + order.total, 0);
    const orderCount = currentOrders.length;
    const previousOrderCount = previousOrders.length;
    const avgOrderValue = paidCurrent.length > 0 ? revenue / paidCurrent.length : 0;
    const previousAvgOrderValue =
      paidPrevious.length > 0 ? previousRevenue / paidPrevious.length : 0;

    const currentOrderMap = new Map(currentOrders.map((order) => [order.id, order]));
    const unitsByProduct = new Map<string, number>();
    orderItems.forEach((item) => {
      const order = currentOrderMap.get(item.order_id);
      if (!order || order.payment_status !== 'paid') return;
      unitsByProduct.set(item.title, (unitsByProduct.get(item.title) ?? 0) + item.quantity);
    });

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
      revenue,
      orderCount,
      avgOrderValue,
      previousRevenue,
      previousOrderCount,
      previousAvgOrderValue,
      revenueSeries: buildRevenueSeries(range, orders),
      topProducts,
      lowStockProducts,
      totalProducts: products.length,
    };
  }, [orders, products, orderItems, range]);

  const kpis = [
    {
      label: 'Total Revenue',
      value: dashboard.revenue,
      prefix: 'â‚¦',
      change: formatChange(dashboard.revenue, dashboard.previousRevenue),
      icon: Wallet,
    },
    {
      label: 'Total Orders',
      value: dashboard.orderCount,
      prefix: '',
      change: formatChange(dashboard.orderCount, dashboard.previousOrderCount),
      icon: ShoppingBag,
    },
    {
      label: 'Total Customers',
      value: customerCount,
      prefix: '',
      change: null,
      icon: Users,
    },
    {
      label: 'Avg Order Value',
      value: Math.round(dashboard.avgOrderValue),
      prefix: 'â‚¦',
      change: formatChange(dashboard.avgOrderValue, dashboard.previousAvgOrderValue),
      icon: TrendingUp,
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] text-text-primary">Dashboard</h1>
          <p className="text-[14px] text-text-secondary">
            Storefront performance, inventory health, and recent orders.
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
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-white rounded-xl border border-border-subtle shadow-card p-6 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-[13px] text-text-secondary font-medium">
                  {kpi.label}
                </span>
                <div className="w-9 h-9 rounded-lg bg-royal_purple/10 text-royal_purple flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="flex items-baseline justify-between">
                <p className="font-display text-[30px] text-text-primary">
                  <AnimatedCounter target={kpi.value} prefix={kpi.prefix} />
                </p>
                {kpi.change && (
                  <span
                    className={`text-[12px] font-medium px-2 py-0.5 rounded-full ${kpi.change.className}`}
                  >
                    {kpi.change.label}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-xl border border-border-subtle shadow-card p-6">
          <h2 className="font-display text-[20px] text-text-primary mb-6">
            Revenue ({range})
          </h2>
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
          <h2 className="font-display text-[20px] text-text-primary mb-6">
            Top Selling Products
          </h2>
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
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-[20px] text-text-primary flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            Low Stock Alerts (&lt; 10 units)
          </h2>
          <Link href="/admin/products" className="text-[13px] text-royal_purple hover:underline">
            Manage Inventory â†’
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
                className="py-3 flex items-center justify-between text-[14px]"
              >
                <div>
                  <p className="font-medium text-text-primary">{product.title}</p>
                  <p className="text-[12px] text-text-secondary">SKU: {product.sku || 'â€”'}</p>
                </div>
                <div className="flex items-center gap-4">
                  <span>{formatCurrency(product.price)}</span>
                  <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[12px] font-medium">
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
