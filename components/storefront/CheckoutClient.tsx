'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Check,
  Clock,
  CreditCard,
  ImageIcon,
  Landmark,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Tag,
  Truck,
  X,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import {
  NIGERIAN_STATES,
  buildWhatsAppUrl,
  formatCurrency,
  getShippingCostForMethod,
} from '@/lib/utils';
import type { CartItem, ShippingMethod, SiteSettings } from '@/types';
import type { CheckoutContent } from '@/lib/storefront-content';
import {
  HEAVY_ITEM_RATE_PER_KG,
  calculateDeliveryFee,
  estimateOrderParcel,
  getDeliveryZoneForState,
  getDoorDeliveryMethod,
  getPickupMethod,
  getZoneByMethodName,
} from '@/lib/delivery-zones';

export interface PaymentOptions {
  paystack: boolean;
  flutterwave: boolean;
  bank_transfer: boolean;
  pay_on_delivery: boolean;
}

type PaymentMethod = 'paystack' | 'flutterwave' | 'bank_transfer' | 'pay_on_delivery';
type CheckoutStep = 1 | 2 | 'pod';

interface CheckoutClientProps {
  shippingMethods: ShippingMethod[];
  settings: SiteSettings;
  paymentOptions: PaymentOptions;
  content: CheckoutContent;
  /** Builder-only preview items; disables cart mutations while previewing. */
  previewItems?: CartItem[];
  /** Builder-only initial step so both checkout steps can be previewed. */
  initialStep?: CheckoutStep;
}

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  paystack: 'Card / Debit Card (Paystack)',
  flutterwave: 'Flutterwave',
  bank_transfer: 'Bank Transfer',
  pay_on_delivery: 'Pay on Delivery',
};

const PREFERRED_DELIVERY_TIMES = [
  'Any time',
  'Morning (8am – 12pm)',
  'Afternoon (12pm – 4pm)',
  'Evening (4pm – 7pm)',
];

const EASE_OUT = [0.25, 0.1, 0.25, 1] as [number, number, number, number];

export function CheckoutClient({
  shippingMethods,
  settings,
  paymentOptions,
  content,
  previewItems,
  initialStep = 1,
}: CheckoutClientProps) {
  const router = useRouter();
  const cart = useCart();
  const previewMode = previewItems !== undefined;
  const items = previewMode ? previewItems : cart.items;
  const subtotal = previewMode
    ? items.reduce((sum, item) => sum + item.price * item.quantity, 0)
    : cart.subtotal;
  const clearCart = previewMode ? () => undefined : cart.clearCart;
  const closeCart = previewMode ? () => undefined : cart.closeCart;
  const { user, profile } = useAuth();

  const symbol = settings.currency_symbol || '₦';
  const code = settings.currency_code || 'NGN';

  const [step, setStep] = useState<CheckoutStep>(initialStep);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [podError, setPodError] = useState<string | null>(null);
  const [redirecting, setRedirecting] = useState<{ url: string; orderNumber: string } | null>(
    null
  );

  const [form, setForm] = useState({
    fullName: previewMode ? 'Ada Obi' : '',
    email: previewMode ? 'ada@example.com' : '',
    phone: previewMode ? '0803 123 4567' : '',
    state: previewMode ? 'Lagos' : '',
    city: previewMode ? 'Ikeja' : '',
    lga: previewMode ? 'Ikeja' : '',
    addressLine1: previewMode ? '12 Example Street' : '',
    addressLine2: previewMode ? '' : '',
    deliveryInstructions: '',
  });

  const [podForm, setPodForm] = useState({
    receiverName: '',
    email: '',
    phone: '',
    alternatePhone: '',
    state: '',
    city: '',
    lga: '',
    address: '',
    landmark: '',
    preferredTime: 'Any time',
    notes: '',
  });

  const [selectedShippingId, setSelectedShippingId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(
    initialStep === 2 && paymentOptions.bank_transfer ? 'bank_transfer' : null
  );
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  // Prefill from the signed-in customer's profile.
  useEffect(() => {
    if (!user && !profile) return;
    setForm((prev) => ({
      ...prev,
      fullName: prev.fullName || profile?.full_name || '',
      email: prev.email || profile?.email || user?.email || '',
      phone: prev.phone || profile?.phone || '',
    }));
  }, [user, profile]);

  const availablePayments = useMemo(() => {
    const list: PaymentMethod[] = [];
    if (paymentOptions.paystack) list.push('paystack');
    if (paymentOptions.flutterwave) list.push('flutterwave');
    if (paymentOptions.bank_transfer) list.push('bank_transfer');
    if (paymentOptions.pay_on_delivery) list.push('pay_on_delivery');
    return list;
  }, [paymentOptions]);

  const pickupMethod = useMemo(() => getPickupMethod(shippingMethods), [shippingMethods]);
  const deliveryZone = useMemo(() => getDeliveryZoneForState(form.state), [form.state]);
  const doorMethod = useMemo(
    () => getDoorDeliveryMethod(shippingMethods, form.state),
    [shippingMethods, form.state]
  );
  const isPickup = Boolean(pickupMethod && selectedShippingId === pickupMethod.id);
  const activeShipping = isPickup ? pickupMethod : doorMethod;
  const deliveryOptions = useMemo(() => {
    const options: ShippingMethod[] = [];
    if (doorMethod) options.push(doorMethod);
    if (pickupMethod) options.push(pickupMethod);
    return options;
  }, [doorMethod, pickupMethod]);

  const parcel = useMemo(
    () =>
      estimateOrderParcel(
        items.map((item) => ({ title: item.title, quantity: item.quantity }))
      ),
    [items]
  );
  const parcelWeightKg = parcel.billableWeightKg;
  const heavyWeightKg = parcel.billableHeavyWeightKg;
  const standardWeightKg = parcel.billableStandardWeightKg;

  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const activeShippingZone =
    activeShipping && !isPickup
      ? deliveryZone || getZoneByMethodName(activeShipping.name)
      : null;
  // Door delivery is priced per state route: first-kg base fee + extra kg rate.
  const shippingCost = activeShipping
    ? isPickup
      ? getShippingCostForMethod(
          Number(activeShipping.price),
          discountedSubtotal,
          activeShipping.free_shipping_threshold
        )
      : activeShippingZone
      ? calculateDeliveryFee(activeShippingZone, parcelWeightKg, heavyWeightKg)
      : Number(activeShipping.price)
    : 0;
  const taxRate = Number(settings.tax_rate || 0);
  const taxAmount =
    settings.tax_inclusive || taxRate <= 0
      ? 0
      : Number(((discountedSubtotal * taxRate) / 100).toFixed(2));
  const total = Number((discountedSubtotal + shippingCost + taxAmount).toFixed(2));

  // Outside Lagos, Pay on Delivery requires the delivery fee to be paid online
  // by card (Paystack) before dispatch; the balance is paid on delivery.
  const podRequiresUpfrontFee =
    !isPickup &&
    Boolean(deliveryZone) &&
    deliveryZone?.state !== 'Lagos' &&
    shippingCost > 0;
  const podBlocked = podRequiresUpfrontFee && !paymentOptions.paystack;
  const upfrontFeeForPod =
    paymentMethod === 'pay_on_delivery' && podRequiresUpfrontFee ? shippingCost : 0;
  const podBalanceDue = Math.max(0, Number((total - upfrontFeeForPod).toFixed(2)));
  const selectablePayments = useMemo(
    () => availablePayments.filter((method) => !(method === 'pay_on_delivery' && podBlocked)),
    [availablePayments, podBlocked]
  );

  useEffect(() => {
    if (paymentMethod && selectablePayments.includes(paymentMethod)) return;
    setPaymentMethod(selectablePayments[0] || null);
  }, [paymentMethod, selectablePayments]);

  const updateField = (key: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const validateDelivery = (): string | null => {
    if (form.fullName.trim().length < 2) return 'Please enter your full name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) {
      return 'Please enter a valid email address.';
    }
    const phoneDigits = form.phone.replace(/\D/g, '');
    if (phoneDigits.length < 10 || phoneDigits.length > 14) {
      return 'Please enter a valid Nigerian phone number.';
    }
    if (!form.state) return 'Please select your delivery state.';
    if (!form.city.trim()) return 'Please enter your city or town.';
    if (!activeShipping) return 'Please choose a delivery method.';
    if (!isPickup && form.addressLine1.trim().length < 5) {
      return 'Please enter your full delivery address.';
    }
    return null;
  };

  const goToPayment = () => {
    const validationError = validateDelivery();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setStep(2);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponError(null);
    if (!couponInput.trim()) return;
    setApplyingCoupon(true);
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
      setApplyingCoupon(false);
    }
  };

  const openPodForm = () => {
    const validationError = validateDelivery();
    if (validationError) {
      setError(validationError);
      setStep(1);
      return;
    }
    setError(null);
    setPodError(null);
    setPodForm({
      receiverName: form.fullName,
      email: form.email,
      phone: form.phone,
      alternatePhone: '',
      state: form.state,
      city: form.city,
      lga: form.lga,
      address: form.addressLine1,
      landmark: form.addressLine2,
      preferredTime: 'Any time',
      notes: form.deliveryInstructions,
    });
    setStep('pod');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePlaceOrder = async () => {
    if (!paymentMethod) {
      setError('Please choose a payment method.');
      return;
    }
    if (paymentMethod === 'pay_on_delivery') {
      if (podBlocked) {
        setError(
          'Pay on Delivery outside Lagos requires the delivery fee to be paid online by card, but card payment is not available right now. Please choose another payment method.'
        );
        return;
      }
      openPodForm();
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId || null,
            quantity: i.quantity,
          })),
          customer: {
            fullName: form.fullName.trim(),
            email: form.email.trim(),
            phone: form.phone.trim(),
            state: form.state,
            city: form.city.trim(),
            lga: form.lga.trim(),
            addressLine1: form.addressLine1.trim(),
            addressLine2: form.addressLine2.trim(),
            deliveryInstructions: form.deliveryInstructions.trim(),
          },
          shippingMethodId: activeShipping?.id || selectedShippingId,
          couponCode: appliedCoupon || undefined,
          paymentMethod,
          honeypot,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'We could not place your order. Please try again.');
      }

      clearCart();
      closeCart();

      const redirectUrl: string = data.redirectUrl;
      if (/^https?:\/\//i.test(redirectUrl)) {
        window.location.assign(redirectUrl);
      } else {
        router.push(redirectUrl);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed. Please try again.');
      setSubmitting(false);
    }
  };

  const updatePodField = (key: keyof typeof podForm, value: string) => {
    setPodForm((prev) => ({ ...prev, [key]: value }));
  };

  const validatePod = (): string | null => {
    if (podForm.receiverName.trim().length < 2) {
      return "Please enter the receiver's full name.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(podForm.email.trim())) {
      return 'Please enter a valid email address for your order confirmation.';
    }
    const phoneDigits = podForm.phone.replace(/\D/g, '');
    if (phoneDigits.length < 10 || phoneDigits.length > 14) {
      return 'Please enter a valid phone number for the receiver.';
    }
    if (podForm.alternatePhone.trim()) {
      const altDigits = podForm.alternatePhone.replace(/\D/g, '');
      if (altDigits.length < 10 || altDigits.length > 14) {
        return 'Please enter a valid alternate phone number, or leave it blank.';
      }
    }
    if (!podForm.state) return 'Please select your delivery state.';
    if (!podForm.city.trim()) return 'Please enter your city or town.';
    if (!isPickup && podForm.address.trim().length < 5) {
      return 'Please enter your full delivery address.';
    }
    return null;
  };

  const handlePodSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validatePod();
    if (validationError) {
      setPodError(validationError);
      return;
    }
    setPodError(null);
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId || null,
            quantity: i.quantity,
          })),
          customer: {
            fullName: podForm.receiverName.trim(),
            email: podForm.email.trim().toLowerCase(),
            phone: podForm.phone.trim(),
            state: podForm.state,
            city: podForm.city.trim(),
            lga: podForm.lga.trim(),
            addressLine1: isPickup ? 'Pickup at store' : podForm.address.trim(),
            addressLine2: '',
            deliveryInstructions: podForm.notes.trim(),
          },
          pod: {
            alternatePhone: podForm.alternatePhone.trim(),
            landmark: podForm.landmark.trim(),
            preferredTime: podForm.preferredTime.trim(),
            notes: podForm.notes.trim(),
          },
          shippingMethodId: activeShipping?.id || selectedShippingId,
          couponCode: appliedCoupon || undefined,
          paymentMethod: 'pay_on_delivery',
          honeypot,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'We could not submit your Pay on Delivery order. Please try again.');
      }

      clearCart();
      closeCart();

      const whatsappUrl: string | undefined = data.whatsappUrl;
      if (whatsappUrl) {
        setRedirecting({ url: whatsappUrl, orderNumber: data.orderNumber || '' });
        // Show a short confirmation beat, then hand the customer off to WhatsApp.
        window.setTimeout(() => {
          window.location.href = whatsappUrl;
        }, 1200);
        return;
      }

      const redirectUrl: string = data.redirectUrl || '/';
      if (/^https?:\/\//i.test(redirectUrl)) {
        window.location.assign(redirectUrl);
      } else {
        router.push(redirectUrl);
      }
    } catch (err) {
      setPodError(
        err instanceof Error ? err.message : 'Could not submit your order. Please try again.'
      );
      setSubmitting(false);
    }
  };

  const whatsappUrl = buildWhatsAppUrl(
    settings,
    `Hello ${settings.site_name}, I need help completing my order.`
  );

  if (items.length === 0 && !submitting) {
    return (
      <div className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-20 lg:py-28 text-center">
        <h1 data-bg-field="emptyTitle" className="font-display font-extrabold text-[30px] sm:text-[36px] text-text-primary mb-3">
          {content.emptyTitle}
        </h1>
        <p data-bg-field="emptyBody" className="text-[15px] text-text-secondary mb-8">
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

  const stepNumber = step === 'pod' ? 3 : step;
  const stepItems = [
    { n: 1, label: content.deliveryStepLabel, field: 'deliveryStepLabel' },
    { n: 2, label: content.paymentStepLabel, field: 'paymentStepLabel' },
    ...(step === 'pod' ? [{ n: 3, label: 'Pay on Delivery', field: '' }] : []),
  ];

  return (
    <div className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-8 lg:py-14">
      <nav aria-label="Breadcrumb" className="text-[12px] text-text-secondary mb-3">
        <Link href="/cart" className="hover:text-royal_purple">
          Cart
        </Link>
        <span className="mx-1.5">/</span>
        <span className="text-text-primary font-medium">Checkout</span>
      </nav>

      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
        <div>
          <h1 data-bg-field="title" className="font-display font-extrabold text-[30px] sm:text-[38px] tracking-tight text-text-primary">
            {content.title}
          </h1>
          <p data-bg-field={user ? 'accountNote' : 'guestNote'} className="text-[14px] text-text-secondary mt-1">
            {user ? content.accountNote : content.guestNote}
          </p>
        </div>

        {/* Step indicator */}
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[12px] sm:text-[13px] font-semibold">
          {stepItems.map((item, idx) => {
            const done = stepNumber > item.n;
            const active = stepNumber === item.n;
            return (
              <li key={item.n} className="flex items-center gap-1.5 sm:gap-2">
                {idx > 0 && (
                  <span className="w-3 sm:w-6 h-px bg-border-subtle" aria-hidden="true" />
                )}
                <span className={`flex items-center gap-1.5 ${active || done ? 'text-royal_purple' : 'text-text-secondary'}`}>
                  <motion.span
                    key={`${item.n}-${done ? 'done' : 'todo'}`}
                    initial={{ scale: 0.7, opacity: 0.5 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[12px] ${
                      done
                        ? 'bg-royal_purple text-white'
                        : active
                        ? 'border border-royal_purple text-royal_purple bg-royal_purple-soft'
                        : 'border border-border-subtle'
                    }`}
                  >
                    {done ? <Check className="w-3.5 h-3.5" /> : item.n}
                  </motion.span>
                  <span data-bg-field={item.field || undefined} className="whitespace-nowrap">{item.label}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
        <div className="lg:col-span-7 space-y-6">
          {step === 1 && (
            <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-5 sm:p-7 space-y-6">
              <div>
                <h2 data-bg-field="contactTitle" className="font-display font-bold text-[20px] text-text-primary mb-1">
                  {content.contactTitle}
                </h2>
                <p data-bg-field="contactBody" className="text-[13px] text-text-secondary">
                  {content.contactBody}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Full Name"
                  required
                  autoComplete="name"
                  value={form.fullName}
                  onChange={(e) => updateField('fullName', e.target.value)}
                />
                <Input
                  label="Email Address"
                  type="email"
                  required
                  autoComplete="email"
                  value={form.email}
                  onChange={(e) => updateField('email', e.target.value)}
                />
              </div>

              <Input
                label="Phone Number"
                type="tel"
                required
                autoComplete="tel"
                placeholder="e.g. 0803 123 4567"
                value={form.phone}
                onChange={(e) => updateField('phone', e.target.value)}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="checkout-state" className="block text-[13px] font-medium text-text-primary mb-1.5">
                    State <span className="text-destructive">*</span>
                  </label>
                  <select
                    id="checkout-state"
                    required
                    value={form.state}
                    onChange={(e) => updateField('state', e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-border-subtle bg-white text-[14px] text-text-primary focus:outline-none focus:border-royal_purple focus:ring-2 focus:ring-royal_purple/15"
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
                  autoComplete="address-level2"
                  value={form.city}
                  onChange={(e) => updateField('city', e.target.value)}
                />
              </div>

              <Input
                label="Local Government Area (LGA)"
                autoComplete="address-level3"
                value={form.lga}
                onChange={(e) => updateField('lga', e.target.value)}
              />

              {!isPickup && (
                <>
                  <Input
                    label="Street Address"
                    required
                    autoComplete="address-line1"
                    placeholder="House number, street, area"
                    value={form.addressLine1}
                    onChange={(e) => updateField('addressLine1', e.target.value)}
                  />
                  <Input
                    label="Apartment, Suite, Landmark (optional)"
                    autoComplete="address-line2"
                    value={form.addressLine2}
                    onChange={(e) => updateField('addressLine2', e.target.value)}
                  />
                </>
              )}

              <div>
                <label htmlFor="checkout-instructions" className="block text-[13px] font-medium text-text-primary mb-1.5">
                  Delivery Instructions (optional)
                </label>
                <textarea
                  id="checkout-instructions"
                  rows={3}
                  maxLength={500}
                  value={form.deliveryInstructions}
                  onChange={(e) => updateField('deliveryInstructions', e.target.value)}
                  placeholder="Preferred delivery time, nearest landmark, or other notes"
                  className="w-full p-3.5 rounded-xl border border-border-subtle text-[14px] text-text-primary focus:outline-none focus:border-royal_purple focus:ring-2 focus:ring-royal_purple/15"
                />
              </div>

              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display font-bold text-[16px] text-text-primary flex items-center gap-2">
                    <Truck className="w-4 h-4 text-royal_purple" /> Delivery Method
                  </h3>
                  {deliveryZone && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-royal_purple-soft px-2.5 py-1 text-[11px] font-semibold text-royal_purple">
                      <MapPin className="w-3 h-3" /> {deliveryZone.label}
                    </span>
                  )}
                </div>

                {shippingMethods.length === 0 ? (
                  <p className="text-[13px] text-destructive">
                    No delivery options are configured right now. Please contact support to place an
                    order.
                  </p>
                ) : (
                  <>
                    {!form.state && (
                      <div className="flex items-start gap-2.5 rounded-xl border border-dashed border-border-subtle bg-background-lavender p-3.5 text-[13px] text-text-secondary">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-royal_purple" />
                        <span>
                          Select your state above to see your door delivery fee.
                        </span>
                      </div>
                    )}

                    {form.state && deliveryZone && !doorMethod && (
                      <div className="flex items-start gap-2.5 rounded-xl border border-dashed border-border-subtle bg-background-lavender p-3.5 text-[13px] text-text-secondary">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-royal_purple" />
                        <span>
                          Door delivery to {deliveryZone.label} is not available right now. Please
                          contact support.
                        </span>
                      </div>
                    )}

                    <div className="space-y-3">
                      {deliveryOptions.map((method) => {
                        const selected = activeShipping?.id === method.id;
                        const methodZone = getZoneByMethodName(method.name);
                        const free =
                          !methodZone &&
                          method.free_shipping_threshold !== null &&
                          method.free_shipping_threshold !== undefined &&
                          discountedSubtotal >= Number(method.free_shipping_threshold);
                        const methodCost = methodZone
                          ? calculateDeliveryFee(methodZone, parcelWeightKg, heavyWeightKg)
                          : free
                          ? 0
                          : Number(method.price);
                        return (
                          <label
                            key={method.id}
                            className={`flex items-center justify-between gap-3 p-4 rounded-xl border cursor-pointer transition-colors ${
                              selected
                                ? 'border-royal_purple bg-royal_purple-soft/50'
                                : 'border-border-subtle hover:border-royal_purple/40'
                            }`}
                          >
                            <span className="flex items-start gap-3">
                              <input
                                type="radio"
                                name="shippingMethod"
                                checked={selected}
                                onChange={() => setSelectedShippingId(method.id)}
                                className="mt-1 accent-[#5B2E91]"
                              />
                              <span>
                                <span className="block text-[14px] font-semibold text-text-primary">
                                  {method.name}
                                </span>
                                {method.description && (
                                  <span className="block text-[12px] text-text-secondary mt-0.5">
                                    {method.description}
                                  </span>
                                )}
                                <span className="block text-[12px] text-text-secondary mt-0.5">
                                  {method.estimated_delivery}
                                </span>
                                {methodZone && (
                                  <span className="block text-[11.5px] text-text-secondary mt-1">
                                    {heavyWeightKg > 0
                                      ? `Heavy/bulky freight ${heavyWeightKg} kg × ${formatCurrency(
                                          HEAVY_ITEM_RATE_PER_KG,
                                          symbol,
                                          code
                                        )}/kg · standard kg at GIG route rate (~${methodZone.distanceKm.toLocaleString(
                                          'en-NG'
                                        )} km).`
                                      : `Standard GIG Logistics rate from Lagos (~${methodZone.distanceKm.toLocaleString(
                                          'en-NG'
                                        )} km).`}
                                  </span>
                                )}
                                {!methodZone && !free && method.free_shipping_threshold != null && (
                                  <span className="block text-[11.5px] font-medium text-royal_purple mt-1">
                                    Free delivery from{' '}
                                    {formatCurrency(Number(method.free_shipping_threshold), symbol, code)}
                                  </span>
                                )}
                                {!methodZone && free && (
                                  <span className="block text-[11.5px] font-medium text-success mt-1">
                                    Free delivery applied on this order
                                  </span>
                                )}
                              </span>
                            </span>
                            <span className="text-[14px] font-semibold text-text-primary shrink-0">
                              {methodCost === 0 ? 'Free' : formatCurrency(methodCost, symbol, code)}
                            </span>
                          </label>
                        );
                      })}
                    </div>

                    {deliveryZone && doorMethod && (
                      <p className="text-[12px] text-text-secondary leading-relaxed">
                        Door delivery to {deliveryZone.label}:{' '}
                        {formatCurrency(shippingCost, symbol, code)} (standard GIG Logistics flat
                        rate from Lagos; ~{deliveryZone.distanceKm.toLocaleString('en-NG')} km).{' '}
                        {deliveryZone.state !== 'Lagos' &&
                          'Pay on Delivery outside Lagos requires this delivery fee online by card before dispatch; the balance is paid on delivery.'}
                      </p>
                    )}
                  </>
                )}
              </div>

              {error && (
                <p role="alert" className="text-[13px] text-destructive font-medium">
                  {error}
                </p>
              )}

              <div className="flex justify-end pt-2">
                <Button variant="primary" size="lg" onClick={goToPayment}>
                  Continue to Payment <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <>
              <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-5 sm:p-7 space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 data-bg-field="paymentTitle" className="font-display font-bold text-[20px] text-text-primary mb-1">
                      {content.paymentTitle}
                    </h2>
                    <p data-bg-field="paymentBody" className="text-[13px] text-text-secondary">
                      {content.paymentBody}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-royal_purple shrink-0">
                    <Lock className="w-3.5 h-3.5" /> Secure
                  </span>
                </div>

                {availablePayments.length === 0 ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 space-y-3">
                    <p data-bg-field="noPaymentsTitle" className="text-[14px] font-semibold text-amber-900">
                      {content.noPaymentsTitle}
                    </p>
                    <p data-bg-field="noPaymentsBody" className="text-[13px] text-amber-800 leading-relaxed">
                      {content.noPaymentsBody}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {settings.contact_phone && (
                        <a
                          href={`tel:${settings.contact_phone}`}
                          className="inline-flex items-center h-10 px-4 rounded-lg bg-white border border-amber-300 text-[13px] font-semibold text-text-primary"
                        >
                          Call {settings.contact_phone}
                        </a>
                      )}
                      {whatsappUrl && (
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#1FA855] text-white text-[13px] font-semibold"
                        >
                          <MessageCircle className="w-4 h-4" /> WhatsApp Enquiry
                        </a>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {availablePayments.map((method) => {
                      const selected = paymentMethod === method;
                      const methodBlocked = method === 'pay_on_delivery' && podBlocked;
                      const Icon =
                        method === 'bank_transfer'
                          ? Landmark
                          : method === 'pay_on_delivery'
                          ? Banknote
                          : CreditCard;
                      return (
                        <label
                          key={method}
                          className={`flex items-start gap-3 p-4 rounded-xl border transition-colors ${
                            methodBlocked
                              ? 'opacity-60 cursor-not-allowed border-border-subtle'
                              : selected
                              ? 'border-royal_purple bg-royal_purple-soft/50 cursor-pointer'
                              : 'border-border-subtle hover:border-royal_purple/40 cursor-pointer'
                          }`}
                        >
                          <input
                            type="radio"
                            name="paymentMethod"
                            checked={selected}
                            disabled={methodBlocked}
                            onChange={() => {
                              if (!methodBlocked) setPaymentMethod(method);
                            }}
                            className="mt-1 accent-[#5B2E91]"
                          />
                          <Icon className="w-5 h-5 text-royal_purple shrink-0 mt-0.5" />
                          <span className="flex-1">
                            <span className="block text-[14px] font-semibold text-text-primary">
                              {PAYMENT_LABELS[method]}
                            </span>
                            <span className="block text-[12px] text-text-secondary mt-0.5 leading-relaxed">
                              {method === 'paystack' &&
                                'Pay securely with your debit or credit card via Paystack (card payments only). You will be redirected to Paystack to complete payment.'}
                              {method === 'flutterwave' &&
                                'Pay securely with card, bank transfer or USSD on Flutterwave. You will be redirected to complete payment.'}
                              {method === 'bank_transfer' &&
                                'Transfer the exact total to our bank account using your order number as reference. We confirm orders after verifying the transfer.'}
                              {method === 'pay_on_delivery' &&
                                (podRequiresUpfrontFee
                                  ? `Outside Lagos, pay the delivery fee of ${formatCurrency(
                                      shippingCost,
                                      symbol,
                                      code
                                    )} online by card via Paystack now and pay the balance on delivery.${
                                      podBlocked
                                        ? ' Card payment is not available right now, so Pay on Delivery is unavailable for this state.'
                                        : ''
                                    }`
                                  : 'Fill a short delivery form, then continue with us on WhatsApp to confirm. Pay with cash or bank transfer when your order arrives.')}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}

                {paymentMethod === 'pay_on_delivery' && paymentOptions.pay_on_delivery && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, ease: EASE_OUT }}
                    className="rounded-xl bg-royal_purple-soft/60 border border-royal_purple/15 p-4 text-[13px] text-text-secondary space-y-2"
                  >
                    <p className="font-semibold text-text-primary flex items-center gap-2">
                      <Banknote className="w-4 h-4 text-royal_purple" />
                      How Pay on Delivery works
                    </p>
                    {podRequiresUpfrontFee ? (
                      <>
                        <div className="rounded-lg bg-white border border-royal_purple/15 p-3 space-y-1">
                          <div className="flex items-center justify-between gap-3">
                            <span>Delivery fee due online now (card via Paystack)</span>
                            <span className="font-bold text-text-primary">
                              {formatCurrency(shippingCost, symbol, code)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-3">
                            <span>Balance due on delivery</span>
                            <span className="font-bold text-text-primary">
                              {formatCurrency(podBalanceDue, symbol, code)}
                            </span>
                          </div>
                        </div>
                        <ol className="space-y-1.5 pl-1">
                          <li className="flex gap-2">
                            <span className="font-bold text-royal_purple">1.</span>
                            Pay the delivery fee online by card via Paystack — this confirms your order for
                            dispatch.
                          </li>
                          <li className="flex gap-2">
                            <span className="font-bold text-royal_purple">2.</span>
                            Fill the delivery details form that opens next.
                          </li>
                          <li className="flex gap-2">
                            <span className="font-bold text-royal_purple">3.</span>
                            You are redirected to WhatsApp to confirm delivery with our team.
                          </li>
                          <li className="flex gap-2">
                            <span className="font-bold text-royal_purple">4.</span>
                            Pay the remaining balance to the delivery agent when your order arrives.
                          </li>
                        </ol>
                      </>
                    ) : (
                      <ol className="space-y-1.5 pl-1">
                        <li className="flex gap-2">
                          <span className="font-bold text-royal_purple">1.</span>
                          Place your order — no online payment needed now.
                        </li>
                        <li className="flex gap-2">
                          <span className="font-bold text-royal_purple">2.</span>
                          Fill the delivery details form that opens next.
                        </li>
                        <li className="flex gap-2">
                          <span className="font-bold text-royal_purple">3.</span>
                          You are redirected to WhatsApp to confirm delivery with our team.
                        </li>
                        <li className="flex gap-2">
                          <span className="font-bold text-royal_purple">4.</span>
                          Pay the delivery agent when your order arrives.
                        </li>
                      </ol>
                    )}
                    <p data-bg-field="payOnDeliveryNote" className="pt-1">{content.payOnDeliveryNote}</p>
                    {settings.pay_on_delivery_note && (
                      <p className="pt-1 whitespace-pre-line font-medium text-text-primary">
                        {settings.pay_on_delivery_note}
                      </p>
                    )}
                  </motion.div>
                )}

                {paymentMethod === 'bank_transfer' && paymentOptions.bank_transfer && (
                  <div className="rounded-xl bg-background-lavender border border-border-subtle p-4 text-[13px] text-text-secondary space-y-1">
                    <p data-bg-field="bankTransferDetailsTitle" className="font-semibold text-text-primary">{content.bankTransferDetailsTitle}</p>
                    {settings.bank_name && <p>Bank: {settings.bank_name}</p>}
                    {settings.bank_account_name && <p>Account name: {settings.bank_account_name}</p>}
                    {settings.bank_account_number && <p>Account number: {settings.bank_account_number}</p>}
                    {settings.bank_transfer_instructions && (
                      <p className="whitespace-pre-line pt-1">{settings.bank_transfer_instructions}</p>
                    )}
                    <p data-bg-field="bankTransferNote" className="pt-1">
                      {content.bankTransferNote}
                    </p>
                  </div>
                )}

                <div className="rounded-xl bg-background-lavender border border-border-subtle p-4 text-[13px] text-text-secondary space-y-1">
                  <p className="font-semibold text-text-primary">Delivering to</p>
                  <p>{form.fullName} · {form.phone}</p>
                  <p>
                    {isPickup
                      ? content.pickupLabel
                      : `${form.addressLine1}${form.addressLine2 ? `, ${form.addressLine2}` : ''}`}
                  </p>
                  <p>
                    {form.city}
                    {form.lga ? `, ${form.lga}` : ''}, {form.state}
                  </p>
                  <p>{form.email}</p>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-[12px] font-semibold text-royal_purple hover:underline pt-1 cursor-pointer"
                  >
                    Edit delivery details
                  </button>
                </div>

                {error && (
                  <p role="alert" className="text-[13px] text-destructive font-medium">
                    {error}
                  </p>
                )}

                <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
                  <Button variant="ghost" onClick={() => setStep(1)} disabled={submitting}>
                    <ArrowLeft className="w-4 h-4" /> Back to Delivery
                  </Button>
                  <Button
                    variant="primary"
                    size="lg"
                    onClick={handlePlaceOrder}
                    disabled={submitting || availablePayments.length === 0 || !paymentMethod}
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-4 h-4" />
                    )}
                    {submitting
                      ? 'Placing Order…'
                      : paymentMethod === 'pay_on_delivery'
                      ? podRequiresUpfrontFee
                        ? `Continue · Pay ${formatCurrency(shippingCost, symbol, code)} delivery fee now`
                        : `Continue to Delivery Form · ${formatCurrency(total, symbol, code)}`
                      : `Place Order · ${formatCurrency(total, symbol, code)}`}
                  </Button>
                </div>

                <p className="text-[12px] text-text-secondary leading-relaxed flex items-start gap-2">
                  <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-royal_purple" />
                  {paymentMethod === 'pay_on_delivery'
                    ? podRequiresUpfrontFee
                      ? `Delivery fee of ${formatCurrency(
                          shippingCost,
                          symbol,
                          code
                        )} is paid online by card via Paystack before dispatch. Balance of ${formatCurrency(
                          podBalanceDue,
                          symbol,
                          code
                        )} is due on delivery.`
                      : content.payOnDeliveryNote
                    : paymentMethod === 'bank_transfer'
                    ? content.bankTransferPendingNote
                    : content.gatewayPendingNote}
                </p>
              </div>

              <input
                type="text"
                name="company_website"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                className="hidden"
                aria-hidden="true"
              />
            </>
          )}

          {step === 'pod' && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: EASE_OUT }}
              className="space-y-6"
            >
              <form
                onSubmit={handlePodSubmit}
                className="bg-white rounded-2xl border border-border-subtle shadow-card p-5 sm:p-7 space-y-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-royal_purple mb-2">
                      <Banknote className="w-3.5 h-3.5" /> Pay on Delivery
                    </span>
                    <h2 className="font-display font-bold text-[20px] text-text-primary mb-1">
                      <span data-bg-field="payOnDeliveryFormTitle">{content.payOnDeliveryFormTitle}</span>
                    </h2>
                    <p className="text-[13px] text-text-secondary leading-relaxed">
                      <span data-bg-field="payOnDeliveryFormBody">{content.payOnDeliveryFormBody}</span>
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-royal_purple-soft/60 border border-royal_purple/15 p-4 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-white flex items-center justify-center shrink-0 text-royal_purple">
                    <Banknote className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    {podRequiresUpfrontFee ? (
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <p className="text-[12px] text-text-secondary">
                            Delivery fee due online now (card via Paystack)
                          </p>
                          <p className="font-display text-[22px] font-bold text-text-primary leading-tight">
                            {formatCurrency(shippingCost, symbol, code)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[12px] text-text-secondary">Balance due on delivery</p>
                          <p className="font-display text-[22px] font-bold text-text-primary leading-tight">
                            {formatCurrency(podBalanceDue, symbol, code)}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p
                          data-bg-field="payOnDeliveryAmountLabel"
                          className="text-[12px] text-text-secondary"
                        >
                          {content.payOnDeliveryAmountLabel}
                        </p>
                        <p className="font-display text-[22px] font-bold text-text-primary leading-tight">
                          {formatCurrency(total, symbol, code)}
                        </p>
                      </>
                    )}
                    <p className="text-[12px] text-text-secondary mt-1">
                      {items.reduce((n, i) => n + i.quantity, 0)} item
                      {items.reduce((n, i) => n + i.quantity, 0) === 1 ? '' : 's'} ·{' '}
                      {activeShipping ? activeShipping.name : 'Delivery'}
                      {podRequiresUpfrontFee ? ' · Total order ' + formatCurrency(total, symbol, code) : ''}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Receiver's Full Name"
                    required
                    autoComplete="name"
                    value={podForm.receiverName}
                    onChange={(e) => updatePodField('receiverName', e.target.value)}
                  />
                  <Input
                    label="Phone Number"
                    required
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={podForm.phone}
                    onChange={(e) => updatePodField('phone', e.target.value)}
                  />
                </div>

                <Input
                  label="Email Address"
                  type="email"
                  required
                  autoComplete="email"
                  hint="We'll send your order confirmation and receipt to this address."
                  value={podForm.email}
                  onChange={(e) => updatePodField('email', e.target.value)}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Alternate Phone (optional)"
                    type="tel"
                    inputMode="tel"
                    value={podForm.alternatePhone}
                    onChange={(e) => updatePodField('alternatePhone', e.target.value)}
                  />
                  <div>
                    <label
                      htmlFor="pod-preferred-time"
                      className="block text-[13px] font-medium text-text-primary mb-1.5"
                    >
                      Preferred Delivery Time
                    </label>
                    <select
                      id="pod-preferred-time"
                      value={podForm.preferredTime}
                      onChange={(e) => updatePodField('preferredTime', e.target.value)}
                      className="w-full h-11 px-3 rounded-xl border border-border-subtle bg-white text-[14px] text-text-primary focus:outline-none focus:border-royal_purple focus:ring-2 focus:ring-royal_purple/15"
                    >
                      {PREFERRED_DELIVERY_TIMES.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="pod-state"
                      className="block text-[13px] font-medium text-text-primary mb-1.5"
                    >
                      State <span className="text-destructive">*</span>
                    </label>
                    <select
                      id="pod-state"
                      required
                      value={podForm.state}
                      onChange={(e) => {
                        updatePodField('state', e.target.value);
                        updateField('state', e.target.value);
                      }}
                      className="w-full h-11 px-3 rounded-xl border border-border-subtle bg-white text-[14px] text-text-primary focus:outline-none focus:border-royal_purple focus:ring-2 focus:ring-royal_purple/15"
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
                    autoComplete="address-level2"
                    value={podForm.city}
                    onChange={(e) => updatePodField('city', e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Local Government Area (LGA)"
                    autoComplete="address-level3"
                    value={podForm.lga}
                    onChange={(e) => updatePodField('lga', e.target.value)}
                  />
                  <Input
                    label="Nearest Landmark (optional)"
                    value={podForm.landmark}
                    onChange={(e) => updatePodField('landmark', e.target.value)}
                  />
                </div>

                {!isPickup ? (
                  <Input
                    label="Full Delivery Address"
                    required
                    autoComplete="address-line1"
                    value={podForm.address}
                    onChange={(e) => updatePodField('address', e.target.value)}
                  />
                ) : (
                  <div className="rounded-xl bg-background-lavender border border-border-subtle p-4 text-[13px] text-text-secondary flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-royal_purple shrink-0" />
                    {content.pickupLabel}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="pod-notes"
                    className="block text-[13px] font-medium text-text-primary mb-1.5"
                  >
                    Delivery Notes (optional)
                  </label>
                  <textarea
                    id="pod-notes"
                    rows={3}
                    maxLength={500}
                    value={podForm.notes}
                    onChange={(e) => updatePodField('notes', e.target.value)}
                    placeholder="Color, gate description, who to ask for, or any other delivery note"
                    className="w-full p-3.5 rounded-xl border border-border-subtle text-[14px] text-text-primary focus:outline-none focus:border-royal_purple focus:ring-2 focus:ring-royal_purple/15"
                  />
                </div>

                <div className="rounded-xl bg-background-lavender border border-border-subtle p-4 text-[12.5px] text-text-secondary flex items-start gap-2">
                  <Clock className="w-4 h-4 text-royal_purple shrink-0 mt-0.5" />
                  <span>
                    <span data-bg-field="payOnDeliveryFormNote">{content.payOnDeliveryFormNote}</span>
                    {podRequiresUpfrontFee && (
                      <span className="block mt-1 font-medium text-text-primary">
                        Submitting this form takes you to Paystack to pay the{' '}
                        {formatCurrency(shippingCost, symbol, code)} delivery fee by card. The
                        balance of {formatCurrency(podBalanceDue, symbol, code)} is due on delivery.
                      </span>
                    )}
                  </span>
                </div>

                <input
                  type="text"
                  name="company_website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                  className="hidden"
                  aria-hidden="true"
                />

                {podError && (
                  <p role="alert" className="text-[13px] text-destructive font-medium">
                    {podError}
                  </p>
                )}

                <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setPodError(null);
                      setStep(2);
                    }}
                    disabled={submitting}
                  >
                    <ArrowLeft className="w-4 h-4" /> Back to Payment
                  </Button>
                  <Button type="submit" variant="primary" size="lg" disabled={submitting}>
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : podRequiresUpfrontFee ? (
                      <CreditCard className="w-4 h-4" />
                    ) : (
                      <MessageCircle className="w-4 h-4" />
                    )}
                    {submitting ? (
                      podRequiresUpfrontFee ? 'Redirecting to Paystack…' : 'Submitting Order…'
                    ) : podRequiresUpfrontFee ? (
                      `Pay ${formatCurrency(shippingCost, symbol, code)} Delivery Fee`
                    ) : (
                      <span data-bg-field="payOnDeliverySubmitLabel">
                        {content.payOnDeliverySubmitLabel}
                      </span>
                    )}
                  </Button>
                </div>
              </form>
            </motion.div>
          )}
        </div>

        {/* Order Summary */}
        <aside className="lg:col-span-5">
          <div className="bg-white rounded-2xl border border-border-subtle shadow-card p-5 sm:p-6 space-y-5 lg:sticky lg:top-24">
            <h2 className="font-display font-bold text-[19px] text-text-primary">
              <span data-bg-field="summaryTitle">{content.summaryTitle}</span> ({items.reduce((n, i) => n + i.quantity, 0)})
            </h2>

            <ul className="space-y-3.5 max-h-80 overflow-y-auto pr-1">
              {items.map((item) => (
                <li key={item.id} className="flex items-center gap-3">
                  <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-soft_lavender_grey shrink-0 flex items-center justify-center">
                    {item.image ? (
                      <Image src={item.image} alt={item.title} fill sizes="64px" className="object-cover" />
                    ) : (
                      <ImageIcon className="w-5 h-5 text-text-secondary/50" />
                    )}
                    <span className="absolute -top-0 -right-0 min-w-[20px] h-5 px-1 rounded-bl-lg bg-royal_purple text-white text-[11px] font-bold flex items-center justify-center">
                      {item.quantity}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold text-text-primary line-clamp-2">
                      {item.title}
                    </p>
                    {item.variantLabel && (
                      <p className="text-[11px] text-text-secondary">{item.variantLabel}</p>
                    )}
                  </div>
                  <span className="text-[13px] font-semibold text-text-primary shrink-0">
                    {formatCurrency(item.price * item.quantity, symbol, code)}
                  </span>
                </li>
              ))}
            </ul>

            {appliedCoupon ? (
              <div className="flex items-center justify-between rounded-xl bg-royal_purple-soft px-3.5 py-2.5 text-[13px]">
                <span className="font-semibold text-royal_purple">Coupon {appliedCoupon}</span>
                <button
                  type="button"
                  onClick={() => {
                    setAppliedCoupon(null);
                    setDiscountAmount(0);
                  }}
                  aria-label="Remove coupon"
                  className="text-royal_purple cursor-pointer"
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
                      placeholder="Coupon code"
                      aria-label="Coupon code"
                      className="w-full h-10 pl-9 pr-3 text-[14px] border border-border-subtle rounded-lg focus:outline-none focus:border-royal_purple"
                    />
                  </div>
                  <Button type="submit" variant="outline" size="sm" className="h-10" isLoading={applyingCoupon}>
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
                <span>
                  Delivery
                  {activeShipping
                    ? ` (${activeShipping.name}${
                        activeShippingZone && !isPickup ? `, ${parcelWeightKg} kg` : ''
                      })`
                    : ' (select state)'}
                </span>
                <span className="text-text-primary font-medium">
                  {activeShipping
                    ? shippingCost === 0
                      ? 'Free'
                      : formatCurrency(shippingCost, symbol, code)
                    : '—'}
                </span>
              </div>
              {activeShippingZone && !isPickup && (
                <div className="text-[11px] text-text-secondary leading-relaxed space-y-0.5">
                  <p>
                    Estimated parcel {parcelWeightKg} kg
                    {heavyWeightKg > 0 ? ` · heavy/bulky ${heavyWeightKg} kg` : ''}
                  </p>
                  {heavyWeightKg > 0 && (
                    <p>
                      Heavy/bulky freight: {heavyWeightKg} kg ×{' '}
                      {formatCurrency(HEAVY_ITEM_RATE_PER_KG, symbol, code)}/kg ={' '}
                      {formatCurrency(heavyWeightKg * HEAVY_ITEM_RATE_PER_KG, symbol, code)}
                    </p>
                  )}
                  {standardWeightKg > 0 && (
                    <p>
                      Standard items: first kg{' '}
                      {formatCurrency(activeShippingZone.baseFee, symbol, code)}
                      {standardWeightKg > 1
                        ? ` + ${standardWeightKg - 1} extra kg × ${formatCurrency(
                            activeShippingZone.extraPerKg,
                            symbol,
                            code
                          )}`
                        : ''}
                    </p>
                  )}
                </div>
              )}
              {taxAmount > 0 && (
                <div className="flex justify-between text-text-secondary">
                  <span>Tax ({taxRate}%)</span>
                  <span className="text-text-primary font-medium">
                    {formatCurrency(taxAmount, symbol, code)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[19px] font-bold text-text-primary pt-3 border-t border-border-subtle">
                <span>Total</span>
                <span>{formatCurrency(total, symbol, code)}</span>
              </div>
              {paymentMethod === 'pay_on_delivery' && podRequiresUpfrontFee && (
                <div className="rounded-xl bg-royal_purple-soft/60 border border-royal_purple/15 p-3 space-y-1 text-[12.5px]">
                  <div className="flex justify-between gap-3">
                    <span className="text-text-secondary">Due online now (delivery fee)</span>
                    <span className="font-bold text-text-primary">
                      {formatCurrency(shippingCost, symbol, code)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-text-secondary">Balance due on delivery</span>
                    <span className="font-bold text-text-primary">
                      {formatCurrency(podBalanceDue, symbol, code)}
                    </span>
                  </div>
                </div>
              )}
              <p className="text-[11px] text-text-secondary leading-relaxed pt-1">
                <span data-bg-field="totalNote">{content.totalNote}</span>
              </p>
            </div>
          </div>
        </aside>
      </div>

      <AnimatePresence>
        {redirecting && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] bg-royal_purple/60 backdrop-blur-sm flex items-center justify-center p-5"
            role="status"
            aria-live="polite"
          >
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}
              className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-border-subtle p-6 sm:p-8 text-center space-y-4"
            >
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.1, type: 'spring', stiffness: 420, damping: 18 }}
                className="mx-auto w-14 h-14 rounded-full bg-[#1FA855]/12 text-[#1FA855] flex items-center justify-center"
              >
                <Check className="w-7 h-7" />
              </motion.div>
              <div className="space-y-1.5">
                <h2 className="font-display text-[20px] font-bold text-text-primary">
                  Order placed successfully
                </h2>
                {redirecting.orderNumber && (
                  <p className="text-[13px] text-text-secondary">
                    Order number{' '}
                    <span className="font-semibold text-text-primary">{redirecting.orderNumber}</span>
                  </p>
                )}
                <p className="text-[13px] text-text-secondary leading-relaxed">
                  Redirecting you to WhatsApp so our team can confirm your delivery details. If
                  nothing happens, use the button below.
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 text-[12px] font-semibold text-text-secondary">
                <Loader2 className="w-4 h-4 animate-spin text-royal_purple" />
                Opening WhatsApp…
              </div>
              <a
                href={redirecting.url}
                className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-[#1FA855] text-white text-[14px] font-semibold hover:bg-[#188f48] transition-colors"
              >
                <MessageCircle className="w-4 h-4" /> Continue on WhatsApp
              </a>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
