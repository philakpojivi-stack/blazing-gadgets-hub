import React from 'react';
import type { Metadata } from 'next';
import { getPageContent, getShippingMethods, getSiteSettings } from '@/lib/data';
import { CheckoutClient } from '@/components/storefront/CheckoutClient';
import { DEFAULT_CHECKOUT_CONTENT, type CheckoutContent } from '@/lib/storefront-content';
import {
  isFlutterwaveConfigured,
  isPaystackConfigured,
} from '@/lib/payments';
import { resolveStoreWhatsAppNumber } from '@/lib/whatsapp';

export const revalidate = 0;
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Checkout',
  description: 'Complete your order at Blazing Gadgets Hub with secure payment and delivery across Nigeria.',
  alternates: { canonical: '/checkout' },
  robots: { index: false, follow: false },
};

export default async function CheckoutPage() {
  const [shippingMethods, settings, content] = await Promise.all([
    getShippingMethods(),
    getSiteSettings(),
    getPageContent<CheckoutContent>('checkout', DEFAULT_CHECKOUT_CONTENT),
  ]);

  const paymentOptions = {
    paystack: settings.paystack_enabled !== false && isPaystackConfigured(),
    flutterwave: settings.flutterwave_enabled !== false && isFlutterwaveConfigured(),
    bank_transfer:
      settings.bank_transfer_enabled !== false &&
      Boolean(settings.bank_name && settings.bank_account_number),
    pay_on_delivery:
      settings.pay_on_delivery_enabled !== false &&
      Boolean(resolveStoreWhatsAppNumber(settings)),
  };

  return (
    <CheckoutClient
      shippingMethods={shippingMethods}
      settings={settings}
      paymentOptions={paymentOptions}
      content={content}
    />
  );
}
