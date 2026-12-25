'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, Receipt, ShoppingBag, TrendingUp, Users } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/context/ToastContext';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { isActualRevenueStatus, normalizeRevenueStatus } from '@/lib/order-revenue';
import { formatCurrency } from '@/lib/utils';

interface AnalyticsOrder {
  id: string;
  order_number: string;
  email: string;
  total: number;
  payment_status: string;
  fulfillment_status: string;
  revenue_status: string;
  payment_provider: string | null;
  created_at: string;
}

interface AnalyticsProfile {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  created_at: string;
}

interface AnalyticsItem {
  order_id: string;
  title: string;
  quantity: number;
  line_total: number;
}

interface AnalyticsProduct {
  id: string;
  title: string;
  price: number;
  stock_quantity: number;
  availability_status: string;
  status: string;
}

interface MonthlyPoint {
  month: string;
  revenue: number;
  orders: number;
}

function csvCell(value: unknown): string {
  const s = String(value ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function downloadCsv(filename: string, rows: Array<Array<unknown>>) {
  const csv = rows.map((row) => row.map(csvCell).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminAnalyticsPage() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<AnalyticsOrder[]>([]);
  const [profiles, setProfiles] = useState<AnalyticsProfile[]>([]);
  const [items, setItems] = useState<AnalyticsItem[]>([]);
  const [products, setProducts] = useState<AnalyticsProduct[]>([]);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }
    let active = true;
    const supabase = createClient();
    void Promise.all([
      supabase
        .from('orders')
        .select('id, order_number, email, total, payment_status, fulfillment_status, revenue_status, payment_provider, created_at')
        .order('created_at', { ascending: false }),
      supabase.from('profiles').select('id, email, full_name, role, created_at').order('created_at', { ascending: false }),
      supabase.from('order_items').select('order_id, title, quantity, line_total'),
      supabase.from('products').select('id, title, price, stock_quantity, availability_status, status'),
    ]).then(([ordersRes, profilesRes, itemsRes, productsRes]) => {
      if (!active) return;
      if (ordersRes.error) showToast('Could not load orders for analytics.', 'error');
      setOrders((ordersRes.data ?? []) as AnalyticsOrder[]);
      setProfiles((profilesRes.data ?? []) as AnalyticsProfile[]);
      setItems((itemsRes.data ?? []) as AnalyticsItem[]);
      setProducts((productsRes.data ?? []) as AnalyticsProduct[]);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [showToast]);

  const summary = useMemo(() => {
    const nonTestOrders = orders.filter(
      (o) => normalizeRevenueStatus(o.revenue_status) !== 'test'
    );
    const actual = orders.filter((o) => isActualRevenueStatus(o.revenue_status));
    const revenue = actual.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const customers = profiles.filter((p) => p.role !== 'admin');
    return {
      revenue,
      actualOrders: actual.length,
      totalOrders: nonTestOrders.length,
      avgOrderValue: actual.length > 0 ? revenue / actual.length : 0,
      customers: customers.length,
      actualRate: nonTestOrders.length > 0 ? Math.round((actual.length / nonTestOrders.length) * 100) : 0,
    };
  }, [orders, profiles]);

  const monthlyData = useMemo<MonthlyPoint[]>(() => {
    const now = new Date();
    const buckets = new Map<string, MonthlyPoint>();
    for (let i = 5; i >= 0; i--) {
      const month = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}`;
      buckets.set(key, { month: month.toLocaleDateString('en-NG', { month: 'short' }), revenue: 0, orders: 0 });
    }
    orders.forEach((order) => {
      if (normalizeRevenueStatus(order.revenue_status) === 'test') return;
      const date = new Date(order.created_at);
      if (Number.isNaN(date.getTime())) return;
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      const bucket = buckets.get(key);
      if (!bucket) return;
      bucket.orders += 1;
      if (isActualRevenueStatus(order.revenue_status)) bucket.revenue += Number(order.total || 0);
    });
    return Array.from(buckets.values());
  }, [orders]);

  const providerBreakdown = useMemo(() => {
    const map = new Map<string, { provider: string; orders: number; revenue: number }>();
    orders.forEach((o) => {
      if (normalizeRevenueStatus(o.revenue_status) === 'test') return;
      const key = o.payment_provider || 'unassigned';
      const entry = map.get(key) || { provider: key, orders: 0, revenue: 0 };
      entry.orders += 1;
      if (isActualRevenueStatus(o.revenue_status)) entry.revenue += Number(o.total || 0);
      map.set(key, entry);
    });
    return Array.from(map.values()).sort((a, b) => b.orders - a.orders);
  }, [orders]);

  const topProducts = useMemo(() => {
    const actualOrderIds = new Set(
      orders.filter((o) => isActualRevenueStatus(o.revenue_status)).map((o) => o.id)
    );
    const map = new Map<string, { title: string; units: number; revenue: number }>();
    items.forEach((item) => {
      if (!actualOrderIds.has(item.order_id)) return;
      const entry = map.get(item.title) || { title: item.title, units: 0, revenue: 0 };
      entry.units += Number(item.quantity || 0);
      entry.revenue += Number(item.line_total || 0);
      map.set(item.title, entry);
    });
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 8);
  }, [items, orders]);

  const exportOrders = () => {
    const header = ['Order Number', 'Date', 'Email', 'Total', 'Payment Status', 'Revenue Category', 'Fulfillment Status', 'Provider'];
    const rows = orders.map((o) => [
      o.order_number,
      new Date(o.created_at).toISOString(),
      o.email,
      o.total,
      o.payment_status,
      normalizeRevenueStatus(o.revenue_status),
      o.fulfillment_status,
      o.payment_provider || '',
    ]);
    downloadCsv(`blazing-gadgets-orders-analytics-${new Date().toISOString().slice(0, 10)}.csv`, [header, ...rows]);
  };

  const exportCustomers = () => {
    const header = ['Name', 'Email', 'Role', 'Joined'];
    const rows = profiles.map((p) => [
      p.full_name || '',
      p.email,
      p.role,
      new Date(p.created_at).toISOString(),
    ]);
    downloadCsv(`blazing-gadgets-customers-${new Date().toISOString().slice(0, 10)}.csv`, [header, ...rows]);
  };

  const exportProducts = () => {
    const header = ['Product', 'Price', 'Stock Quantity', 'Availability', 'Status'];
    const rows = products.map((p) => [
      p.title,
      p.price,
      p.stock_quantity,
      p.availability_status,
      p.status,
    ]);
    downloadCsv(`blazing-gadgets-products-${new Date().toISOString().slice(0, 10)}.csv`, [header, ...rows]);
  };

  const kpis = [
    { label: 'Actual Revenue', value: formatCurrency(summary.revenue), icon: TrendingUp },
    { label: 'Actual Orders', value: `${summary.actualOrders} / ${summary.totalOrders}`, icon: ShoppingBag },
    { label: 'Avg Order Value', value: formatCurrency(Math.round(summary.avgOrderValue)), icon: Receipt },
    { label: 'Registered Customers', value: String(summary.customers), icon: Users },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-[30px] sm:text-[34px] tracking-tight text-text-primary">
            Analytics
          </h1>
          <p className="text-[14px] text-text-secondary mt-1">
            Real revenue, order and customer figures from your database. Nothing is estimated or
            fabricated.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={exportOrders} disabled={orders.length === 0}>
            <Download className="w-4 h-4" /> Orders CSV
          </Button>
          <Button variant="outline" size="sm" onClick={exportCustomers} disabled={profiles.length === 0}>
            <Download className="w-4 h-4" /> Customers CSV
          </Button>
          <Button variant="outline" size="sm" onClick={exportProducts} disabled={products.length === 0}>
            <Download className="w-4 h-4" /> Products CSV
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="bg-white rounded-2xl border border-border-subtle shadow-card p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-text-secondary">
                  {kpi.label}
                </p>
                <span className="w-9 h-9 rounded-xl bg-royal_purple-soft text-royal_purple flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <p className="font-display font-extrabold text-[26px] text-text-primary mt-2">{kpi.value}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-6">
          <h2 className="font-display font-bold text-[19px] text-text-primary mb-1">Revenue Over Time</h2>
          <p className="text-[12.5px] text-text-secondary mb-5">Actual revenue orders, last 6 months (NGN)</p>
          <div className="h-72">
            {loading ? (
              <div className="h-full rounded-xl skeleton-shimmer" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E1F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `₦${Number(v).toLocaleString('en-NG')}`} width={80} />
                  <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                  <Line type="monotone" dataKey="revenue" stroke="#5B2E91" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-6">
          <h2 className="font-display font-bold text-[19px] text-text-primary mb-1">Orders Over Time</h2>
          <p className="text-[12.5px] text-text-secondary mb-5">Non-test orders placed, last 6 months</p>
          <div className="h-72">
            {loading ? (
              <div className="h-full rounded-xl skeleton-shimmer" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E7E1F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="orders" fill="#5B2E91" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-6">
          <h2 className="font-display font-bold text-[19px] text-text-primary mb-4">Revenue by Payment Method</h2>
          {providerBreakdown.length === 0 ? (
            <p className="text-[13.5px] text-text-secondary">No orders yet.</p>
          ) : (
            <div className="space-y-3">
              {providerBreakdown.map((row) => (
                <div key={row.provider} className="flex items-center justify-between gap-3 text-[13.5px]">
                  <span className="font-medium text-text-primary capitalize">
                    {row.provider.replace(/_/g, ' ')}
                  </span>
                  <span className="text-text-secondary">
                    {row.orders} order{row.orders === 1 ? '' : 's'} ·{' '}
                    <span className="font-semibold text-text-primary">{formatCurrency(row.revenue)}</span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-6">
          <h2 className="font-display font-bold text-[19px] text-text-primary mb-4">Top Products by Revenue</h2>
          {topProducts.length === 0 ? (
            <p className="text-[13.5px] text-text-secondary">No order items recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {topProducts.map((row) => (
                <div key={row.title} className="flex items-center justify-between gap-3 text-[13.5px]">
                  <span className="font-medium text-text-primary line-clamp-1">{row.title}</span>
                  <span className="text-text-secondary shrink-0">
                    {row.units} unit{row.units === 1 ? '' : 's'} ·{' '}
                    <span className="font-semibold text-text-primary">{formatCurrency(row.revenue)}</span>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
