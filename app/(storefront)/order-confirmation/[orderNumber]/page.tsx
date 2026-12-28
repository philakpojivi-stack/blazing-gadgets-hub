import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import {
  Banknote,
  CheckCircle2,
  Clock,
  ImageIcon,
  Landmark,
  MessageCircle,
  Package,
  Phone,
  ShieldCheck,
  Truck,
  XCircle,
} from 'lucide-react';
import { createAdminClient } from '@/lib/supabase/admin';
import { getPageContent, getSiteSettings } from '@/lib/data';
import { DEFAULT_ORDER_CONTENT, type OrderContent } from '@/lib/storefront-content';
import { verifyGatewayReference } from '@/lib/payment-service';
import {
  buildPayOnDeliveryWhatsAppMessage,
  buildWhatsAppUrl,
  formatCurrency,
  formatDateTime,
} from '@/lib/utils';
import type { Order, OrderItem, OrderTimelineEntry, Payment, PaymentStatus, SiteSettings } from '@/types';
import { VerifyPaymentButton, BankTransferForm } from '@/components/storefront/OrderActions';

export const revalidate = 0;
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Order Confirmation',
  robots: { index: false, follow: false },
};

type SearchParams = Record<string, string | string[] | undefined>;

function first(v: string | string[] | undefined): string {
  if (Array.isArray(v)) return v[0] || '';
  return v || '';
}

async function loadOrder(orderNumber: string, token: string) {
  const admin = createAdminClient();
  const { data } = await admin
    .from('orders')
    .select(
      '*, items:order_items(*), timeline:order_timeline(*), payments(*), delivery:delivery_records(*)'
    )
    .eq('order_number', orderNumber)
    .eq('public_token', token)
    .maybeSingle();
  return (data as Order | null) || null;
}

const PAYMENT_BADGE: Record<string, { label: string; className: string }> = {
  paid: { label: 'Payment Confirmed', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  pending: { label: 'Awaiting Payment', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  failed: { label: 'Payment Not Completed', className: 'bg-red-50 text-red-700 border-red-200' },
  refunded: { label: 'Refunded', className: 'bg-neutral-100 text-neutral-700 border-neutral-200' },
};

const FULFILLMENT_LABEL: Record<string, string> = {
  pending: 'Order Placed',
  confirmed: 'Order Confirmed',
  processing: 'Processing',
  dispatched: 'Dispatched',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  returned: 'Returned',
};

const PROVIDER_LABEL: Record<string, string> = {
  paystack: 'Paystack',
  flutterwave: 'Flutterwave',
  bank_transfer: 'Bank Transfer',
  pay_on_delivery: 'Pay on Delivery',
  manual: 'Manual Confirmation',
};

export default async function OrderConfirmationPage({
  params,
  searchParams,
}: {
  params: { orderNumber: string };
  searchParams: SearchParams;
}) {
  const orderNumber = decodeURIComponent(params.orderNumber || '').trim().toUpperCase();
  const token = first(searchParams.token).trim();
  const [settings, content] = await Promise.all([
    getSiteSettings(),
    getPageContent<OrderContent>('order', DEFAULT_ORDER_CONTENT),
  ]);

  if (!orderNumber || !token) {
    return <OrderAccessHelp orderNumber={orderNumber} content={content} />;
  }

  let order: Order | null = null;
  try {
    order = await loadOrder(orderNumber, token);
  } catch (err) {
    console.error('Order confirmation load error:', err);
  }

  if (!order) {
    return <OrderAccessHelp orderNumber={orderNumber} content={content} />;
  }

  // If the customer just returned from a payment gateway callback, verify
  // server-to-server before rendering the status.
  const callbackStatus = first(searchParams.status).toLowerCase();
  const hasGatewayCallback = Boolean(
    first(searchParams.reference) ||
      first(searchParams.trxref) ||
      first(searchParams.tx_ref) ||
      first(searchParams.transaction_id)
  );

  const provider = order.payment_provider || '';
  const callbackUpfrontFlow =
    provider === 'pay_on_delivery' && Number(order.upfront_amount || 0) > 0;
  if (
    order.payment_status === 'pending' &&
    !order.upfront_paid_at &&
    (provider === 'paystack' || provider === 'flutterwave' || callbackUpfrontFlow) &&
    hasGatewayCallback &&
    callbackStatus !== 'cancelled'
  ) {
    try {
      let reference = order.payment_reference || '';
      if (!reference) {
        const gatewayProvider = callbackUpfrontFlow ? 'paystack' : provider;
        const payment = (order.payments || [])
          .filter((p) => p.provider === gatewayProvider)
          .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0];
        reference = payment?.reference || '';
      }
      if (reference) {
        await verifyGatewayReference(reference);
        const refreshed = await loadOrder(orderNumber, token);
        if (refreshed) order = refreshed;
      }
    } catch (err) {
      console.error('Callback verification error:', err);
    }
  }

  const items = (order.items || []) as OrderItem[];
  const timeline = [...((order.timeline || []) as OrderTimelineEntry[])].sort((a, b) =>
    a.created_at < b.created_at ? -1 : 1
  );
  const payments = (order.payments || []) as Payment[];
  const latestPayment = [...payments].sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0];

  const paid = order.payment_status === 'paid';
  const isBankTransfer = provider === 'bank_transfer';
  const isPayOnDelivery = provider === 'pay_on_delivery';
  const isGateway = provider === 'paystack' || provider === 'flutterwave';
  const latestFailed = latestPayment?.status === 'failed';
  const upfrontRequired = Number(order.upfront_amount || 0) > 0;
  const upfrontPaid = upfrontRequired && Boolean(order.upfront_paid_at);
  const amountPaid = Number(order.amount_paid || 0);
  const balanceDue = Math.max(0, Number(order.total) - amountPaid);
  const awaitingUpfront = !paid && upfrontRequired && !upfrontPaid;
  const upfrontSettled = !paid && upfrontRequired && upfrontPaid;
  const badge = paid
    ? PAYMENT_BADGE.paid
    : upfrontSettled
    ? { label: 'Delivery Fee Paid', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
    : latestFailed && !upfrontPaid
    ? PAYMENT_BADGE.failed
    : awaitingUpfront
    ? { label: 'Delivery Fee Due', className: 'bg-amber-50 text-amber-800 border-amber-200' }
    : isPayOnDelivery
    ? { label: 'Pay on Delivery', className: 'bg-royal_purple-soft text-royal_purple border-royal_purple/20' }
    : PAYMENT_BADGE[order.payment_status] || PAYMENT_BADGE.pending;
  const hasFailureBanner = !paid && latestFailed && !upfrontPaid && !upfrontSettled;
  const statusTitle = paid
    ? content.paidTitle
    : upfrontSettled
    ? 'Delivery fee confirmed — balance due on delivery'
    : hasFailureBanner
    ? content.failedTitle
    : awaitingUpfront && !latestFailed
    ? 'Pay the delivery fee to confirm dispatch'
    : isBankTransfer
    ? content.bankTransferReceivedTitle
    : isPayOnDelivery
    ? content.payOnDeliveryTitle
    : content.gatewayPendingTitle;
  const statusBody = paid
    ? content.paidBody
    : upfrontSettled
    ? 'We have received your delivery fee. Your order is confirmed for processing and the remaining balance is payable to the delivery agent when your order arrives.'
    : hasFailureBanner
    ? content.failedBody
    : awaitingUpfront && !latestFailed
    ? `Your order is reserved. Pay the delivery fee of ${formatCurrency(
        Number(order.upfront_amount || 0),
        settings.currency_symbol || '₦',
        settings.currency_code || 'NGN'
      )} online by card via Paystack before dispatch; the remaining balance is payable on delivery.`
    : isBankTransfer
    ? content.bankTransferReceivedBody
    : isPayOnDelivery
    ? content.payOnDeliveryBody
    : content.gatewayPendingBody;

  const symbol = settings.currency_symbol || '₦';
  const code = settings.currency_code || 'NGN';
  const delivery = Array.isArray(order.delivery) ? order.delivery[0] : order.delivery;
  const address = order.shipping_address || ({} as Order['shipping_address']);

  const whatsappUrl = buildWhatsAppUrl(
    settings,
    `Hello ${settings.site_name}, I need support with my order ${order.order_number}.`
  );

  const podWhatsappUrl = isPayOnDelivery
    ? buildWhatsAppUrl(
        settings,
        buildPayOnDeliveryWhatsAppMessage({
          siteName: settings.site_name || 'Blazing Gadgets Hub',
          orderNumber: order.order_number,
          customerName: address.full_name || '',
          phone: address.phone || '',
          email: order.email || null,
          alternatePhone: address.alternate_phone || null,
          address: address.address_line1 || null,
          city: address.city || null,
          lga: address.lga || null,
          state: address.state || null,
          landmark: address.landmark || null,
          preferredTime: address.preferred_delivery_time || null,
          deliveryInstructions: address.delivery_instructions || null,
          items: items.map((item) => ({
            title: item.title,
            quantity: item.quantity,
            lineTotal: Number(item.line_total),
          })),
          subtotal: Number(order.subtotal),
          shippingCost: Number(order.shipping_cost),
          total: Number(order.total),
          currencySymbol: symbol,
        })
      )
    : null;

  const paymentRefForSupport = order.payment_reference || latestPayment?.reference || '';

  return (
    <div className="max-w-container mx-auto px-5 sm:px-6 lg:px-10 py-8 lg:py-14">
      <nav aria-label="Breadcrumb" className="text-[12px] text-text-secondary mb-4">
        <Link href="/" className="hover:text-royal_purple">
          Home
        </Link>
        <span className="mx-1.5">/</span>
        <span className="text-text-primary font-medium">Order {order.order_number}</span>
      </nav>

      {/* Status header */}
      <div
        className={`rounded-2xl border p-6 sm:p-8 mb-8 ${
          paid || upfrontSettled
            ? 'bg-emerald-50/70 border-emerald-200'
            : hasFailureBanner
            ? 'bg-red-50/70 border-red-200'
            : 'bg-background-lavender border-border-subtle'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start gap-4">
          <span
            className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${
              paid || upfrontSettled
                ? 'bg-emerald-100 text-emerald-700'
                : hasFailureBanner
                ? 'bg-red-100 text-red-700'
                : 'bg-white text-royal_purple border border-border-subtle'
            }`}
          >
            {paid || upfrontSettled ? (
              <CheckCircle2 className="w-6 h-6" />
            ) : hasFailureBanner ? (
              <XCircle className="w-6 h-6" />
            ) : (
              <Clock className="w-6 h-6" />
            )}
          </span>
          <div className="flex-1">
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-text-secondary mb-1">
              Order {order.order_number}
            </p>
            <h1 className="font-display font-extrabold text-[26px] sm:text-[34px] leading-tight tracking-tight text-text-primary">
              {statusTitle}
            </h1>
            <p className="text-[14px] text-text-secondary leading-relaxed mt-2 max-w-2xl">
              {statusBody}
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-4">
              <span className={`inline-flex items-center px-3 py-1 rounded-full border text-[12px] font-semibold ${badge.className}`}>
                {badge.label}
              </span>
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-white border border-border-subtle text-[12px] font-semibold text-text-primary">
                {FULFILLMENT_LABEL[order.fulfillment_status] || order.fulfillment_status}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left column */}
        <div className="lg:col-span-8 space-y-6">
          {/* Payment actions */}
          {!paid && (isGateway || awaitingUpfront) && (
            <section className="rounded-2xl border border-border-subtle bg-white p-5 sm:p-6">
              <h2 className="font-display font-bold text-[18px] text-text-primary mb-2 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-royal_purple" /> {content.paymentVerificationTitle}
              </h2>
              <p className="text-[13px] text-text-secondary leading-relaxed mb-4">
                {content.paymentVerificationBody.replace(
                  /the provider below/g,
                  PROVIDER_LABEL[awaitingUpfront ? 'paystack' : provider] || 'the provider'
                )}
              </p>
              <VerifyPaymentButton
                orderNumber={order.order_number}
                token={token}
                provider={awaitingUpfront ? 'paystack' : provider}
                content={content}
              />
            </section>
          )}

          {!paid && isPayOnDelivery && (
            <section className="rounded-2xl border border-royal_purple/20 bg-white p-5 sm:p-6 space-y-4">
              <h2 className="font-display font-bold text-[18px] text-text-primary flex items-center gap-2">
                <Banknote className="w-5 h-5 text-royal_purple" /> Pay on Delivery
              </h2>
              {upfrontRequired ? (
                <>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div
                      className={`rounded-xl p-4 flex flex-wrap items-center justify-between gap-2 ${
                        upfrontPaid
                          ? 'bg-emerald-50 border border-emerald-200'
                          : 'bg-amber-50 border border-amber-200'
                      }`}
                    >
                      <div>
                        <p className="text-[12px] text-text-secondary">
                          {upfrontPaid ? 'Delivery fee paid online' : 'Delivery fee due online (card via Paystack)'}
                        </p>
                        <p className="font-display text-[24px] font-bold text-text-primary leading-tight">
                          {formatCurrency(Number(order.upfront_amount), symbol, code)}
                        </p>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1.5 text-[12px] font-semibold ${
                          upfrontPaid ? 'text-emerald-700' : 'text-amber-800'
                        }`}
                      >
                        {upfrontPaid ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" /> Confirmed
                          </>
                        ) : (
                          <>
                            <Clock className="w-3.5 h-3.5" /> Due before dispatch
                          </>
                        )}
                      </span>
                    </div>
                    <div className="rounded-xl bg-royal_purple-soft/60 p-4 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[12px] text-text-secondary">Balance due on delivery</p>
                        <p className="font-display text-[24px] font-bold text-text-primary leading-tight">
                          {formatCurrency(balanceDue, symbol, code)}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-royal_purple">
                        <Clock className="w-3.5 h-3.5" /> Due when your order arrives
                      </span>
                    </div>
                  </div>
                  <p className="text-[13px] text-text-secondary leading-relaxed">
                    {upfrontPaid
                      ? 'Your delivery fee has been received. Pay the remaining balance to the delivery agent when your order arrives.'
                      : 'Orders outside Lagos paid on delivery require the delivery fee to be paid online by card before dispatch. If you have already completed the card payment, tap “Verify Payment” above to refresh your order status. The remaining balance is paid when your order arrives.'}
                  </p>
                </>
              ) : (
                <>
                  <div className="rounded-xl bg-royal_purple-soft/60 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-[12px] text-text-secondary">{content.payOnDeliveryAmountLabel}</p>
                      <p className="font-display text-[24px] font-bold text-text-primary leading-tight">
                        {formatCurrency(Number(order.total), symbol, code)}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-royal_purple">
                      <Clock className="w-3.5 h-3.5" /> Due when your order arrives
                    </span>
                  </div>
                  <p className="text-[13px] text-text-secondary leading-relaxed">
                    {content.payOnDeliveryBody}
                  </p>
                </>
              )}
              {settings.pay_on_delivery_note && (
                <p className="text-[13px] text-text-secondary leading-relaxed whitespace-pre-line">
                  {settings.pay_on_delivery_note}
                </p>
              )}
              {podWhatsappUrl && (
                <a
                  href={podWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-[#1FA855] hover:bg-[#178A45] text-white text-[13px] font-semibold transition-colors"
                >
                  <MessageCircle className="w-4 h-4" /> {content.payOnDeliveryWhatsappLabel}
                </a>
              )}
            </section>
          )}

          {!paid && isBankTransfer && (
            <section className="rounded-2xl border border-border-subtle bg-white p-5 sm:p-6 space-y-4">
              <h2 className="font-display font-bold text-[18px] text-text-primary flex items-center gap-2">
                <Landmark className="w-5 h-5 text-royal_purple" /> {content.bankTransferDetailsTitle}
              </h2>
              {settings.bank_name || settings.bank_account_number ? (
                <dl className="rounded-xl bg-background-lavender p-4 text-[14px] space-y-2">
                  {settings.bank_name && (
                    <div className="flex justify-between gap-4">
                      <dt className="text-text-secondary">Bank</dt>
                      <dd className="font-semibold text-text-primary">{settings.bank_name}</dd>
                    </div>
                  )}
                  {settings.bank_account_name && (
                    <div className="flex justify-between gap-4">
                      <dt className="text-text-secondary">Account Name</dt>
                      <dd className="font-semibold text-text-primary">{settings.bank_account_name}</dd>
                    </div>
                  )}
                  {settings.bank_account_number && (
                    <div className="flex justify-between gap-4">
                      <dt className="text-text-secondary">Account Number</dt>
                      <dd className="font-semibold text-text-primary">{settings.bank_account_number}</dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-4">
                    <dt className="text-text-secondary">Amount</dt>
                    <dd className="font-bold text-text-primary">
                      {formatCurrency(Number(order.total), symbol, code)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-text-secondary">Transfer Reference</dt>
                    <dd className="font-semibold text-text-primary">{order.order_number}</dd>
                  </div>
                </dl>
              ) : (
                <p className="text-[13px] text-text-secondary">
                  {content.bankTransferFallbackBody}
                </p>
              )}
              {settings.bank_transfer_instructions && (
                <p className="text-[13px] text-text-secondary leading-relaxed whitespace-pre-line">
                  {settings.bank_transfer_instructions}
                </p>
              )}
              <div className="border-t border-border-subtle pt-4">
                <BankTransferForm orderNumber={order.order_number} token={token} content={content} />
              </div>
            </section>
          )}

          {/* Timeline */}
          <section className="rounded-2xl border border-border-subtle bg-white p-5 sm:p-6">
            <h2 className="font-display font-bold text-[18px] text-text-primary mb-4">
              {content.progressTitle}
            </h2>
            {timeline.length === 0 ? (
              <p className="text-[13px] text-text-secondary">{content.progressEmpty}</p>
            ) : (
              <ol className="space-y-4">
                {timeline.map((entry, idx) => (
                  <li key={entry.id || idx} className="flex gap-3">
                    <span className="mt-1.5 w-2 h-2 rounded-full bg-royal_purple shrink-0" />
                    <div>
                      <p className="text-[13px] font-semibold text-text-primary capitalize">
                        {(entry.status || '').replace(/_/g, ' ')}
                      </p>
                      {entry.note && (
                        <p className="text-[13px] text-text-secondary leading-relaxed">
                          {entry.note}
                        </p>
                      )}
                      <p className="text-[11px] text-text-secondary mt-0.5">
                        {formatDateTime(entry.created_at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {/* Delivery */}
          <section className="rounded-2xl border border-border-subtle bg-white p-5 sm:p-6">
            <h2 className="font-display font-bold text-[18px] text-text-primary mb-4 flex items-center gap-2">
              <Truck className="w-5 h-5 text-royal_purple" /> {content.deliveryTitle}
            </h2>
            <div className="grid sm:grid-cols-2 gap-4 text-[13px]">
              <div>
                <p className="text-text-secondary mb-1">Delivery Method</p>
                <p className="font-semibold text-text-primary">{order.shipping_method}</p>
                {delivery?.estimated_delivery_window && (
                  <p className="text-text-secondary mt-1">
                    Delivery window: {delivery.estimated_delivery_window}
                  </p>
                )}
                {delivery?.tracking_number && (
                  <p className="text-text-secondary mt-1">
                    Tracking: {delivery.tracking_number}
                    {delivery.carrier ? ` (${delivery.carrier})` : ''}
                  </p>
                )}
                {order.tracking_number && !delivery?.tracking_number && (
                  <p className="text-text-secondary mt-1">
                    Tracking: {order.tracking_number}
                    {order.tracking_carrier ? ` (${order.tracking_carrier})` : ''}
                  </p>
                )}
              </div>
              <div>
                <p className="text-text-secondary mb-1">Deliver To</p>
                {address.full_name && (
                  <p className="font-semibold text-text-primary">{address.full_name}</p>
                )}
                {address.address_line1 && <p className="text-text-secondary">{address.address_line1}</p>}
                {address.address_line2 && <p className="text-text-secondary">{address.address_line2}</p>}
                <p className="text-text-secondary">
                  {[address.city, address.lga, address.state].filter(Boolean).join(', ')}
                </p>
                {address.phone && <p className="text-text-secondary mt-1">{address.phone}</p>}
                {address.alternate_phone && (
                  <p className="text-text-secondary">Alternate phone: {address.alternate_phone}</p>
                )}
                {address.landmark && (
                  <p className="text-text-secondary">Landmark: {address.landmark}</p>
                )}
                {address.preferred_delivery_time && (
                  <p className="text-text-secondary">
                    Preferred time: {address.preferred_delivery_time}
                  </p>
                )}
              </div>
            </div>
            {address.delivery_instructions && (
              <p className="text-[12px] text-text-secondary mt-3 pt-3 border-t border-border-subtle">
                Delivery instructions: {address.delivery_instructions}
              </p>
            )}
          </section>
        </div>

        {/* Right column: summary */}
        <aside className="lg:col-span-4 space-y-6">
          <section className="rounded-2xl border border-border-subtle bg-white p-5 sm:p-6">
            <h2 className="font-display font-bold text-[18px] text-text-primary mb-4">
              {content.summaryTitle}
            </h2>
            <ul className="space-y-3.5 mb-5">
              {items.map((item) => (
                <li key={item.id} className="flex items-center gap-3">
                  <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-soft_lavender_grey shrink-0 flex items-center justify-center">
                    {item.image_url ? (
                      <Image src={item.image_url} alt={item.title} fill sizes="56px" className="object-cover" />
                    ) : (
                      <ImageIcon className="w-5 h-5 text-text-secondary/50" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold text-text-primary line-clamp-2">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-text-secondary">
                      Qty {item.quantity}
                      {item.variant_info
                        ? ` · ${Object.values(item.variant_info).join(' / ')}`
                        : ''}
                    </p>
                  </div>
                  <span className="text-[13px] font-semibold text-text-primary shrink-0">
                    {formatCurrency(Number(item.line_total), symbol, code)}
                  </span>
                </li>
              ))}
            </ul>
            <div className="space-y-2 text-[13px] border-t border-border-subtle pt-4">
              <div className="flex justify-between text-text-secondary">
                <span>Subtotal</span>
                <span className="text-text-primary">{formatCurrency(Number(order.subtotal), symbol, code)}</span>
              </div>
              {Number(order.discount_amount) > 0 && (
                <div className="flex justify-between text-success">
                  <span>Discount{order.coupon_code ? ` (${order.coupon_code})` : ''}</span>
                  <span>−{formatCurrency(Number(order.discount_amount), symbol, code)}</span>
                </div>
              )}
              <div className="flex justify-between text-text-secondary">
                <span>Delivery</span>
                <span className="text-text-primary">
                  {Number(order.shipping_cost) === 0
                    ? 'Free'
                    : formatCurrency(Number(order.shipping_cost), symbol, code)}
                </span>
              </div>
              {Number(order.tax_amount) > 0 && (
                <div className="flex justify-between text-text-secondary">
                  <span>Tax</span>
                  <span className="text-text-primary">
                    {formatCurrency(Number(order.tax_amount), symbol, code)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[17px] font-bold text-text-primary pt-2.5 border-t border-border-subtle">
                <span>Total</span>
                <span>{formatCurrency(Number(order.total), symbol, code)}</span>
              </div>
              {!paid && (upfrontRequired || amountPaid > 0) && (
                <div className="space-y-1.5 pt-2 border-t border-border-subtle text-[12.5px]">
                  <div className="flex justify-between text-text-secondary">
                    <span>Paid online</span>
                    <span className="text-text-primary font-semibold">
                      {formatCurrency(amountPaid, symbol, code)}
                    </span>
                  </div>
                  <div className="flex justify-between text-text-secondary">
                    <span>Balance due on delivery</span>
                    <span className="text-text-primary font-semibold">
                      {formatCurrency(balanceDue, symbol, code)}
                    </span>
                  </div>
                </div>
              )}
              <p className="text-[12px] text-text-secondary pt-1">
                Payment method: {PROVIDER_LABEL[provider] || provider || '—'}
                {(paid || upfrontPaid) && paymentRefForSupport
                  ? ` · Ref: ${paymentRefForSupport}`
                  : ''}
              </p>
            </div>
          </section>

          <section className="rounded-2xl border border-border-subtle bg-white p-5 sm:p-6 space-y-3">
            <h2 className="font-display font-bold text-[16px] text-text-primary flex items-center gap-2">
              <Package className="w-4 h-4 text-royal_purple" /> {content.helpTitle}
            </h2>
            <p className="text-[13px] text-text-secondary leading-relaxed">
              {content.helpBody}{' '}
              <span className="font-semibold text-text-primary">{order.order_number}</span>
            </p>
            <div className="flex flex-col gap-2">
              {whatsappUrl && (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl bg-[#1FA855] hover:bg-[#178A45] text-white text-[13px] font-semibold transition-colors"
                >
                  <MessageCircle className="w-4 h-4" /> {content.helpWhatsappLabel}
                </a>
              )}
              {settings.contact_phone && (
                <a
                  href={`tel:${settings.contact_phone}`}
                  className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl border border-border-subtle text-[13px] font-semibold text-text-primary hover:border-royal_purple/40 transition-colors"
                >
                  <Phone className="w-4 h-4 text-royal_purple" /> {settings.contact_phone}
                </a>
              )}
              <Link
                href="/order-lookup"
                className="text-center text-[13px] font-semibold text-royal_purple hover:underline pt-1"
              >
                {content.helpTrackLabel}
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

function OrderAccessHelp({
  orderNumber,
  content,
}: {
  orderNumber?: string;
  content: OrderContent;
}) {
  return (
    <div className="max-w-xl mx-auto px-5 py-20 text-center">
      <div className="w-16 h-16 rounded-full bg-soft_lavender_grey flex items-center justify-center mx-auto mb-5">
        <ShieldCheck className="w-7 h-7 text-royal_purple" />
      </div>
      <h1 className="font-display font-extrabold text-[26px] text-text-primary mb-2">
        {content.accessTitle}
      </h1>
      <p className="text-[14px] text-text-secondary leading-relaxed mb-6">
        {content.accessBody}
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link
          href="/order-lookup"
          className="inline-flex items-center h-11 px-5 rounded-xl bg-royal_purple hover:bg-royal_purple-hover text-white text-[14px] font-semibold transition-colors"
        >
          {content.accessTrackLabel}
        </Link>
        <Link
          href="/contact"
          className="inline-flex items-center h-11 px-5 rounded-xl border border-border-subtle bg-white text-[14px] font-semibold text-text-primary hover:border-royal_purple/40 transition-colors"
        >
          {content.accessContactLabel}
        </Link>
      </div>
      {orderNumber && (
        <p className="text-[12px] text-text-secondary mt-5">Order reference: {orderNumber}</p>
      )}
    </div>
  );
}
