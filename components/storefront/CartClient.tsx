'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, ImageIcon, Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { Button } from '@/components/ui/Button';
import { formatCurrency } from '@/lib/utils';
import type { CartItem, SiteSettings } from '@/types';
import type { CartContent } from '@/lib/storefront-content';

interface CartClientProps {
  settings: Pick<SiteSettings, 'currency_symbol' | 'currency_code'>;
  content: CartContent;
  /** Builder-only preview items; disables cart mutations while previewing. */
  previewItems?: CartItem[];
}

export function CartClient({ settings, content, previewItems }: CartClientProps) {
  const cart = useCart();
  const previewMode = previewItems !== undefined;
  const items = previewMode ? previewItems : cart.items;
  const subtotal = previewMode
    ? items.reduce((sum, item) => sum + item.price * item.quantity, 0)
    : cart.subtotal;
  const removeItem = previewMode ? () => undefined : cart.removeItem;
  const updateQuantity = previewMode ? () => undefined : cart.updateQuantity;
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);

  const symbol = settings.currency_symbol || '₦';
  const code = settings.currency_code || 'NGN';

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError(null);
    if (!couponInput.trim()) return;
    setApplying(true);
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: couponInput.trim(),
          items: items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId || null,
            quantity: i.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCouponError(data.error || 'Invalid coupon code');
        setAppliedCoupon(null);
        setDiscountAmount(0);
      } else {
        setAppliedCoupon(data.code);
        setDiscountAmount(Number(data.discountAmount) || 0);
        setCouponInput('');
      }
    } catch {
      setCouponError('Could not validate coupon right now. Please try again.');
    } finally {
      setApplying(false);
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setDiscountAmount(0);
    setCouponError(null);
  };

  const discountedSubtotal = Math.max(0, subtotal - discountAmount);

  if (items.length === 0) {
    return (
      <div className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-20 lg:py-28 text-center">
        <div className="w-20 h-20 rounded-full bg-soft_lavender_grey flex items-center justify-center mx-auto mb-6">
          <ShoppingBag className="w-9 h-9 text-royal_purple stroke-[1.5]" />
        </div>
        <h1 data-bg-field="emptyTitle" className="font-display font-extrabold text-[30px] sm:text-[36px] text-text-primary mb-3">
          {content.emptyTitle}
        </h1>
        <p data-bg-field="emptyBody" className="text-[15px] text-text-secondary max-w-md mx-auto mb-8">
          {content.emptyBody}
        </p>
        <Link href="/products">
          <Button variant="primary" size="lg" data-bg-field="emptyCta">
            {content.emptyCta}
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-8 lg:py-14">
      <nav aria-label="Breadcrumb" className="text-[12px] text-text-secondary mb-3">
        <Link href="/" className="hover:text-royal_purple">
          Home
        </Link>
        <span className="mx-1.5">/</span>
        <span className="text-text-primary font-medium">Cart</span>
      </nav>
      <h1 data-bg-field="title" className="font-display font-extrabold text-[30px] sm:text-[38px] tracking-tight text-text-primary mb-8">
        {content.title}
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
        <div className="lg:col-span-8 space-y-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-border-subtle shadow-card p-4 sm:p-5 flex gap-4 sm:gap-5 items-center"
            >
              <Link
                href={`/products/${item.slug}`}
                className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-soft_lavender_grey shrink-0 flex items-center justify-center"
              >
                {item.image ? (
                  <Image src={item.image} alt={item.title} fill sizes="96px" className="object-cover" />
                ) : (
                  <ImageIcon className="w-7 h-7 text-text-secondary/50" />
                )}
              </Link>

              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/products/${item.slug}`}
                      className="font-display font-bold text-[15px] sm:text-[17px] text-text-primary hover:text-royal_purple transition-colors line-clamp-2"
                    >
                      {item.title}
                    </Link>
                    {item.variantLabel && (
                      <p className="text-[12px] text-text-secondary mt-0.5">{item.variantLabel}</p>
                    )}
                    <p className="text-[13px] text-text-secondary mt-1">
                      {formatCurrency(item.price, symbol, code)} each
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    aria-label={`Remove ${item.title}`}
                    className="p-1.5 text-text-secondary hover:text-destructive transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between mt-3">
                  <div className="inline-flex items-center border border-border-subtle rounded-lg bg-white">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, item.quantity - 1)}
                      aria-label="Decrease quantity"
                      className="w-9 h-9 flex items-center justify-center text-text-secondary hover:text-text-primary cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-8 text-center text-[14px] font-semibold">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.id, item.quantity + 1)}
                      aria-label="Increase quantity"
                      className="w-9 h-9 flex items-center justify-center text-text-secondary hover:text-text-primary cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <span className="text-[15px] sm:text-[16px] font-bold text-text-primary">
                    {formatCurrency(item.price * item.quantity, symbol, code)}
                  </span>
                </div>
              </div>
            </div>
          ))}

          <Link
            href="/products"
            className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-royal_purple hover:underline pt-2"
          >
            ← <span data-bg-field="continueLabel">{content.continueLabel}</span>
          </Link>
        </div>

        <aside className="lg:col-span-4">
          <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-5 sm:p-6 space-y-5 sticky top-24">
            <h2 data-bg-field="summaryTitle" className="font-display font-bold text-[20px] text-text-primary">{content.summaryTitle}</h2>

            {appliedCoupon ? (
              <div className="flex items-center justify-between rounded-xl bg-royal_purple-soft px-3.5 py-2.5 text-[13px]">
                <span className="font-semibold text-royal_purple">
                  Coupon {appliedCoupon} applied
                </span>
                <button
                  type="button"
                  onClick={removeCoupon}
                  aria-label="Remove coupon"
                  className="text-royal_purple hover:text-royal_purple-dark cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <form onSubmit={handleApplyCoupon} className="space-y-2">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder={content.couponPlaceholder}
                      data-bg-field="couponPlaceholder"
                      aria-label="Coupon code"
                      className="w-full h-10 pl-9 pr-3 text-[14px] border border-border-subtle rounded-lg focus:outline-none focus:border-royal_purple"
                    />
                  </div>
                  <Button type="submit" variant="outline" size="sm" className="h-10" isLoading={applying}>
                    Apply
                  </Button>
                </div>
                {couponError && (
                  <p role="alert" className="text-[12px] text-destructive font-medium">
                    {couponError}
                  </p>
                )}
              </form>
            )}

            <div className="space-y-2.5 text-[14px] border-t border-border-subtle pt-4">
              <div className="flex justify-between text-text-secondary">
                <span>Subtotal</span>
                <span className="text-text-primary font-medium">
                  {formatCurrency(subtotal, symbol, code)}
                </span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-success font-medium">
                  <span>Discount</span>
                  <span>−{formatCurrency(discountAmount, symbol, code)}</span>
                </div>
              )}
              <div className="flex justify-between text-text-secondary">
                <span>Delivery</span>
                <span>Calculated at checkout</span>
              </div>
              <div className="flex justify-between text-[18px] font-bold text-text-primary pt-3 border-t border-border-subtle">
                <span>Estimated Total</span>
                <span>{formatCurrency(discountedSubtotal, symbol, code)}</span>
              </div>
            </div>

            <Link href="/checkout" className="block">
              <Button variant="primary" size="lg" className="w-full">
                Proceed to Checkout
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
            <p data-bg-field="notice" className="text-[12px] text-text-secondary text-center leading-relaxed">
              {content.notice}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
