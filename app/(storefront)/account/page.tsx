'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, LogOut, MapPin, Package, Plus, Trash2, User } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { NIGERIAN_STATES, formatDate } from '@/lib/utils';
import { formatCurrency } from '@/lib/utils';

const PAYMENT_BADGE: Record<string, string> = {
  paid: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  failed: 'bg-red-50 text-red-700 border-red-200',
  refunded: 'bg-neutral-100 text-neutral-700 border-neutral-200',
};

const FULFILLMENT_LABEL: Record<string, string> = {
  pending: 'Order Placed',
  confirmed: 'Confirmed',
  processing: 'Processing',
  dispatched: 'Dispatched',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  returned: 'Returned',
};

const FULFILLMENT_BADGE: Record<string, string> = {
  pending: 'bg-white text-text-secondary border-border-subtle',
  confirmed: 'bg-royal_purple-soft text-royal_purple border-royal_purple/20',
  processing: 'bg-royal_purple-soft text-royal_purple border-royal_purple/20',
  dispatched: 'bg-amber-50 text-amber-800 border-amber-200',
  shipped: 'bg-amber-50 text-amber-800 border-amber-200',
  delivered: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  cancelled: 'bg-red-50 text-red-700 border-red-200',
  returned: 'bg-neutral-100 text-neutral-700 border-neutral-200',
};

interface AccountOrder {
  id: string;
  order_number: string;
  public_token?: string;
  total: number;
  payment_status: string;
  fulfillment_status: string;
  created_at: string;
  shipping_method: string;
  items?: { id: string; title: string; quantity: number }[];
}

interface AccountAddress {
  id: string;
  full_name: string;
  phone: string;
  address_line1: string;
  address_line2: string | null;
  city: string;
  state: string;
  lga?: string | null;
  zip: string | null;
  country: string;
  is_default?: boolean;
}

const EMPTY_ADDRESS = {
  full_name: '',
  phone: '',
  address_line1: '',
  address_line2: '',
  city: '',
  state: '',
  lga: '',
  zip: '',
};

export default function AccountDashboardPage() {
  const router = useRouter();
  const { user, profile, isLoading, signOut, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'orders' | 'addresses' | 'profile'>('orders');
  const [orders, setOrders] = useState<AccountOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [addresses, setAddresses] = useState<AccountAddress[]>([]);
  const [addressesLoading, setAddressesLoading] = useState(true);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const [newAddress, setNewAddress] = useState(EMPTY_ADDRESS);
  const [savingAddress, setSavingAddress] = useState(false);

  useEffect(() => {
    if (!isLoading && !user && isSupabaseConfigured()) {
      router.push('/account/login');
    }
  }, [isLoading, user, router]);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || '');
      setPhone(profile.phone || '');
    }
  }, [profile]);

  useEffect(() => {
    if (!user || !isSupabaseConfigured()) {
      setOrdersLoading(false);
      setAddressesLoading(false);
      return;
    }
    const supabase = createClient();
    supabase
      .from('orders')
      .select('id, order_number, public_token, total, payment_status, fulfillment_status, created_at, shipping_method, items:order_items(id, title, quantity)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setOrders((data ?? []) as AccountOrder[]);
        setOrdersLoading(false);
      });

    supabase
      .from('addresses')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setAddresses((data ?? []) as AccountAddress[]);
        setAddressesLoading(false);
      });
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isSupabaseConfigured()) return;
    setSavingProfile(true);
    const supabase = createClient();
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: fullName.trim(), phone: phone.trim(), updated_at: new Date().toISOString() })
      .eq('id', profile?.id ?? user.id);
    setSavingProfile(false);
    if (error) {
      showToast('Could not update your profile. Please try again.', 'error');
    } else {
      await refreshProfile();
      showToast('Profile updated', 'success');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      showToast('Password must be at least 8 characters long.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('Passwords do not match.', 'error');
      return;
    }
    setSavingPassword(true);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSavingPassword(false);
    if (error) {
      showToast(error.message || 'Could not update password.', 'error');
    } else {
      setNewPassword('');
      setConfirmPassword('');
      showToast('Password updated successfully', 'success');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isSupabaseConfigured()) return;
    setSavingAddress(true);
    const supabase = createClient();
    const { data, error } = await supabase
      .from('addresses')
      .insert({
        user_id: user.id,
        full_name: newAddress.full_name.trim(),
        phone: newAddress.phone.trim(),
        address_line1: newAddress.address_line1.trim(),
        address_line2: newAddress.address_line2.trim() || null,
        city: newAddress.city.trim(),
        state: newAddress.state,
        zip: newAddress.zip.trim() || null,
        country: 'Nigeria',
        is_default: addresses.length === 0,
      })
      .select()
      .single();
    setSavingAddress(false);
    if (error) {
      showToast('Could not save address. Please try again.', 'error');
    } else if (data) {
      setAddresses((prev) => [data as AccountAddress, ...prev]);
      setNewAddress(EMPTY_ADDRESS);
      showToast('Address saved', 'success');
    }
  };

  const handleSetDefault = async (id: string) => {
    if (!user || !isSupabaseConfigured()) return;
    const supabase = createClient();
    await supabase.from('addresses').update({ is_default: false }).eq('user_id', user.id);
    const { error } = await supabase.from('addresses').update({ is_default: true }).eq('id', id);
    if (error) {
      showToast('Could not update default address.', 'error');
    } else {
      setAddresses((prev) => prev.map((a) => ({ ...a, is_default: a.id === id })));
      showToast('Default address updated', 'success');
    }
  };

  const handleDeleteAddress = async (id: string) => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    const { error } = await supabase.from('addresses').delete().eq('id', id);
    if (error) {
      showToast('Could not remove address.', 'error');
      return;
    }
    setAddresses((prev) => prev.filter((a) => a.id !== id));
    showToast('Address removed', 'info');
  };

  if (isLoading) {
    return (
      <div className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-12 lg:py-20">
        <div className="h-56 rounded-2xl skeleton-shimmer" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const tabs = [
    { id: 'orders' as const, label: 'Order History', icon: Package },
    { id: 'addresses' as const, label: 'Address Book', icon: MapPin },
    { id: 'profile' as const, label: 'Profile & Security', icon: User },
  ];

  return (
    <div className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-10 lg:py-16">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-7 border-b border-border-subtle mb-8">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-royal_purple mb-1.5">
            My Account
          </p>
          <h1 className="font-display font-extrabold text-[30px] sm:text-[36px] tracking-tight text-text-primary">
            Welcome, {profile?.full_name?.split(' ')[0] || user.email?.split('@')[0] || 'there'}
          </h1>
          <p className="text-[14px] text-text-secondary mt-1">{user.email}</p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link href="/account/wishlist">
            <Button variant="outline">My Wishlist</Button>
          </Link>
          <Button
            variant="outline"
            onClick={async () => {
              await signOut();
              router.push('/');
            }}
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <aside className="lg:col-span-3">
          <nav className="flex lg:flex-col gap-2 overflow-x-auto pb-1" aria-label="Account sections">
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`shrink-0 inline-flex items-center gap-2.5 px-4 py-3 rounded-xl text-[14px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-royal_purple text-white'
                      : 'bg-white border border-border-subtle text-text-primary hover:border-royal_purple/30'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="lg:col-span-9">
          {tab === 'orders' && (
            <div className="space-y-4">
              {ordersLoading ? (
                <div className="space-y-3">
                  {[1, 2].map((i) => (
                    <div key={i} className="h-32 rounded-2xl skeleton-shimmer" />
                  ))}
                </div>
              ) : orders.length === 0 ? (
                <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-10 text-center">
                  <div className="w-14 h-14 rounded-full bg-soft_lavender_grey flex items-center justify-center mx-auto mb-4">
                    <Package className="w-6 h-6 text-royal_purple" />
                  </div>
                  <h2 className="font-display font-bold text-[21px] text-text-primary mb-2">
                    No orders yet
                  </h2>
                  <p className="text-[14px] text-text-secondary mb-6 max-w-sm mx-auto">
                    When you place an order, you will be able to track its payment and delivery
                    status here.
                  </p>
                  <Link href="/products">
                    <Button variant="primary">Start Shopping</Button>
                  </Link>
                </div>
              ) : (
                orders.map((order) => (
                  <div
                    key={order.id}
                    className="bg-white rounded-2xl border border-border-subtle shadow-card p-5 sm:p-6"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-border-subtle">
                      <div>
                        <p className="font-display font-bold text-[16px] text-text-primary">
                          {order.order_number}
                        </p>
                        <p className="text-[13px] text-text-secondary mt-0.5">
                          Placed on {formatDate(order.created_at)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2.5 py-1 rounded-full border text-[12px] font-semibold ${
                            PAYMENT_BADGE[order.payment_status] || 'bg-neutral-100 text-neutral-700 border-neutral-200'
                          }`}
                        >
                          {order.payment_status === 'paid' ? 'Paid' : order.payment_status === 'pending' ? 'Awaiting Payment' : order.payment_status}
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-full border text-[12px] font-semibold ${
                            FULFILLMENT_BADGE[order.fulfillment_status] || 'bg-white text-text-secondary border-border-subtle'
                          }`}
                        >
                          {FULFILLMENT_LABEL[order.fulfillment_status] || order.fulfillment_status}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
                      <div className="text-[13px] text-text-secondary">
                        {(order.items ?? []).map((i) => `${i.quantity}× ${i.title}`).join(' · ') ||
                          'Order items'}
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="font-display font-bold text-[16px] text-text-primary">
                          {formatCurrency(Number(order.total))}
                        </span>
                        {order.public_token && (
                          <Link
                            href={`/order-confirmation/${order.order_number}?token=${order.public_token}`}
                            className="inline-flex items-center gap-1 text-[13px] font-semibold text-royal_purple hover:underline"
                          >
                            View Details <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'addresses' && (
            <div className="space-y-6">
              {addressesLoading ? (
                <div className="h-32 rounded-2xl skeleton-shimmer" />
              ) : addresses.length === 0 ? (
                <div className="bg-white rounded-2xl border border-border-subtle p-6 text-[14px] text-text-secondary">
                  You have not saved any delivery addresses yet. Add one below to speed up future
                  checkouts.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className={`rounded-2xl border p-5 ${
                        addr.is_default
                          ? 'border-royal_purple/40 bg-royal_purple-soft/30'
                          : 'border-border-subtle bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="text-[13px] space-y-1">
                          <p className="font-semibold text-[15px] text-text-primary flex items-center gap-2">
                            {addr.full_name}
                            {addr.is_default && (
                              <span className="px-2 py-0.5 rounded-full bg-royal_purple text-white text-[10px] font-bold">
                                Default
                              </span>
                            )}
                          </p>
                          <p className="text-text-secondary">{addr.address_line1}</p>
                          {addr.address_line2 && <p className="text-text-secondary">{addr.address_line2}</p>}
                          <p className="text-text-secondary">
                            {[addr.city, addr.lga, addr.state].filter(Boolean).join(', ')}
                          </p>
                          <p className="text-text-secondary">{addr.phone}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteAddress(addr.id)}
                          aria-label="Delete address"
                          className="p-1.5 text-text-secondary hover:text-destructive cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      {!addr.is_default && (
                        <button
                          type="button"
                          onClick={() => handleSetDefault(addr.id)}
                          className="mt-3 text-[12px] font-semibold text-royal_purple hover:underline cursor-pointer"
                        >
                          Set as default
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <form
                onSubmit={handleAddAddress}
                className="bg-white rounded-2xl border border-border-subtle shadow-card p-5 sm:p-7 space-y-4"
              >
                <h3 className="font-display font-bold text-[19px] text-text-primary flex items-center gap-2">
                  <Plus className="w-4 h-4 text-royal_purple" /> Add New Address
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Full Name"
                    required
                    value={newAddress.full_name}
                    onChange={(e) => setNewAddress({ ...newAddress, full_name: e.target.value })}
                  />
                  <Input
                    label="Phone Number"
                    required
                    value={newAddress.phone}
                    onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })}
                  />
                </div>
                <Input
                  label="Street Address"
                  required
                  value={newAddress.address_line1}
                  onChange={(e) => setNewAddress({ ...newAddress, address_line1: e.target.value })}
                />
                <Input
                  label="Apartment, Suite, Landmark (optional)"
                  value={newAddress.address_line2}
                  onChange={(e) => setNewAddress({ ...newAddress, address_line2: e.target.value })}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="address-state" className="block text-[13px] font-medium text-text-primary mb-1.5">
                      State <span className="text-destructive">*</span>
                    </label>
                    <select
                      id="address-state"
                      required
                      value={newAddress.state}
                      onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })}
                      className="w-full h-11 px-3 rounded-xl border border-border-subtle bg-white text-[14px] focus:outline-none focus:border-royal_purple"
                    >
                      <option value="">Select state</option>
                      {NIGERIAN_STATES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Input
                    label="City / Town"
                    required
                    value={newAddress.city}
                    onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="LGA"
                    value={newAddress.lga}
                    onChange={(e) => setNewAddress({ ...newAddress, lga: e.target.value })}
                  />
                  <Input
                    label="Postal Code (optional)"
                    value={newAddress.zip}
                    onChange={(e) => setNewAddress({ ...newAddress, zip: e.target.value })}
                  />
                </div>
                <Button type="submit" variant="primary" isLoading={savingAddress}>
                  Save Address
                </Button>
              </form>
            </div>
          )}

          {tab === 'profile' && (
            <div className="space-y-6 max-w-xl">
              <form
                onSubmit={handleSaveProfile}
                className="bg-white rounded-2xl border border-border-subtle shadow-card p-5 sm:p-7 space-y-4"
              >
                <h2 className="font-display font-bold text-[19px] text-text-primary">
                  Profile Details
                </h2>
                <Input
                  label="Full Name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  autoComplete="name"
                />
                <Input
                  label="Phone Number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="tel"
                />
                <div>
                  <label className="block text-[13px] font-medium text-text-primary mb-1.5">
                    Email Address
                  </label>
                  <p className="h-11 px-3.5 flex items-center rounded-xl bg-soft_lavender_grey text-[14px] text-text-secondary">
                    {user.email}
                  </p>
                </div>
                <Button type="submit" variant="primary" isLoading={savingProfile}>
                  Save Changes
                </Button>
              </form>

              <form
                onSubmit={handleChangePassword}
                className="bg-white rounded-2xl border border-border-subtle shadow-card p-5 sm:p-7 space-y-4"
              >
                <h2 className="font-display font-bold text-[19px] text-text-primary flex items-center gap-2">
                  <Lock className="w-4 h-4 text-royal_purple" /> Change Password
                </h2>
                <div className="relative">
                  <Input
                    label="New Password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-[34px] p-1 text-text-secondary hover:text-text-primary cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <Input
                  label="Confirm New Password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                <p className="text-[12px] text-text-secondary">Use at least 8 characters.</p>
                <Button type="submit" variant="outline" isLoading={savingPassword}>
                  Update Password
                </Button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
