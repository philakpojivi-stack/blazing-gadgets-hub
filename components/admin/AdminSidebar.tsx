'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  Boxes,
  FolderTree,
  Globe,
  Image as ImageIcon,
  LayoutDashboard,
  Mail,
  LayoutTemplate,
  LogOut,
  Menu,
  Package,
  PanelsTopLeft,
  Settings,
  ShoppingCart,
  Store,
  Tag,
  Truck,
  Users,
  Warehouse,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

const ADMIN_NAV: Array<{
  section: string;
  items: Array<{ label: string; href: string; icon: React.ComponentType<{ className?: string }> }>;
}> = [
  {
    section: 'Overview',
    items: [
      { label: 'Dashboard', href: '/admin', icon: LayoutDashboard },
      { label: 'Analytics', href: '/admin/analytics', icon: BarChart3 },
    ],
  },
  {
    section: 'Sales',
    items: [
      { label: 'Orders & Payments', href: '/admin/orders', icon: ShoppingCart },
      { label: 'Customers', href: '/admin/customers', icon: Users },
      { label: 'Messages', href: '/admin/messages', icon: Mail },
      { label: 'Coupons', href: '/admin/coupons', icon: Tag },
    ],
  },
  {
    section: 'Catalogue & Supply',
    items: [
      { label: 'Products', href: '/admin/products', icon: Package },
      { label: 'Inventory', href: '/admin/inventory', icon: Warehouse },
      { label: 'Categories', href: '/admin/categories', icon: FolderTree },
      { label: 'Suppliers', href: '/admin/suppliers', icon: Truck },
      { label: 'Procurement', href: '/admin/procurement', icon: Boxes },
    ],
  },
  {
    section: 'Content & Brand',
    items: [
      { label: 'Visual Builder', href: '/admin/visual-builder', icon: PanelsTopLeft },
      { label: 'Storefront Editor', href: '/admin/storefront', icon: LayoutTemplate },
      { label: 'Brand & Settings', href: '/admin/settings', icon: Settings },
      { label: 'SEO', href: '/admin/seo', icon: Globe },
      { label: 'Media Library', href: '/admin/media', icon: ImageIcon },
    ],
  },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { profile, user, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const NavContent = () => (
    <div className="flex flex-col h-full bg-white border-r border-border-subtle w-64">
      <div className="h-16 px-5 flex items-center justify-between border-b border-border-subtle">
        <Link href="/admin" className="flex items-center gap-2 min-w-0">
          <span className="w-8 h-8 rounded-lg bg-royal_purple text-white flex items-center justify-center font-display font-extrabold text-[14px] shrink-0">
            B
          </span>
          <span className="min-w-0">
            <span className="block font-display font-extrabold text-[14px] leading-tight text-text-primary truncate">
              Blazing Gadgets
            </span>
            <span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-royal_purple">
              Admin Console
            </span>
          </span>
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
          className="lg:hidden p-1.5 text-text-secondary cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-4">
        {ADMIN_NAV.map((group) => (
          <div key={group.section}>
            <p className="px-3.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-text-secondary/80">
              {group.section}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === '/admin'
                    ? pathname === '/admin'
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 px-3.5 py-2 rounded-lg text-[13.5px] font-medium transition-colors ${
                      active
                        ? 'bg-royal_purple text-white shadow-sm'
                        : 'text-text-secondary hover:text-text-primary hover:bg-soft_lavender_grey'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-border-subtle space-y-1">
        <div className="px-3.5 py-2">
          <p className="text-[12px] font-semibold text-text-primary truncate">
            {profile?.full_name || 'Administrator'}
          </p>
          <p className="text-[11px] text-text-secondary truncate">{user?.email}</p>
        </div>
        <Link
          href="/"
          target="_blank"
          className="flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-[13px] font-medium text-text-secondary hover:text-royal_purple hover:bg-royal_purple-soft transition-colors"
        >
          <Store className="w-4 h-4" />
          <span>View Storefront</span>
        </Link>
        <button
          type="button"
          onClick={async () => {
            await signOut();
            router.replace('/admin/login');
          }}
          className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-[13px] font-medium text-text-secondary hover:text-destructive hover:bg-red-50 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="lg:hidden fixed top-0 inset-x-0 z-30 h-14 bg-white border-b border-border-subtle px-4 flex items-center justify-between">
        <button
          onClick={() => setMobileOpen(true)}
          aria-label="Open admin navigation"
          className="p-2 -ml-2 text-text-primary cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>
        <span className="font-display font-bold text-[15px] text-text-primary">
          Blazing Gadgets Admin
        </span>
        <Link href="/" className="text-[12px] text-royal_purple font-semibold">
          Storefront
        </Link>
      </div>

      {/* Desktop sidebar */}
      <aside className="hidden lg:block shrink-0">
        <div className="sticky top-0 h-screen">
          <NavContent />
        </div>
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-black/40"
          />
          <div className="relative z-10 h-full">
            <NavContent />
          </div>
        </div>
      )}
    </>
  );
}
