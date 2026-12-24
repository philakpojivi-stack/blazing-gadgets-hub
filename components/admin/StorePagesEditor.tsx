'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { AutoSaveStatus } from '@/components/admin/AutoSaveStatus';
import { useToast } from '@/context/ToastContext';
import { useAutoSave, type UseAutoSaveResult } from '@/hooks/useAutoSave';
import { readDraft } from '@/lib/admin-drafts';
import { saveStorefrontContent } from '@/lib/storefront-admin';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import {
  DEFAULT_CART_CONTENT,
  DEFAULT_CHECKOUT_CONTENT,
  DEFAULT_ORDER_CONTENT,
  DEFAULT_PRODUCT_CONTENT,
  DEFAULT_SHOP_CONTENT,
  mergePageContent,
  type CartContent,
  type CheckoutContent,
  type OrderContent,
  type ProductContent,
  type ShopContent,
} from '@/lib/storefront-content';

const textareaClass =
  'w-full p-3 rounded-lg border border-border-subtle text-[14px] bg-white text-text-primary focus:outline-none focus:border-royal_purple';
const labelClass =
  'block text-[12px] uppercase tracking-[0.08em] text-text-secondary font-medium mb-1.5';
const cardClass = 'bg-white rounded-xl border border-border-subtle shadow-card p-6 space-y-5';
const addBtnClass =
  'text-[13px] font-medium text-royal_purple hover:underline cursor-pointer inline-flex items-center gap-1';
const iconBtnClass =
  'h-11 px-3 rounded-lg border border-border-subtle text-text-secondary hover:text-destructive hover:border-destructive/40 cursor-pointer inline-flex items-center justify-center shrink-0';

type SectionKey = 'shop' | 'product' | 'cart' | 'checkout' | 'order';

const DRAFT_KEYS: Record<SectionKey, string> = {
  shop: 'bg_draft_v1_storefront_shop',
  product: 'bg_draft_v1_storefront_product',
  cart: 'bg_draft_v1_storefront_cart',
  checkout: 'bg_draft_v1_storefront_checkout',
  order: 'bg_draft_v1_storefront_order',
};

const savePageContent = saveStorefrontContent;

const SECTIONS: { key: SectionKey; label: string }[] = [
  { key: 'shop', label: 'Shop & Categories' },
  { key: 'product', label: 'Product Page' },
  { key: 'cart', label: 'Cart Page' },
  { key: 'checkout', label: 'Checkout' },
  { key: 'order', label: 'Order Tracking & Confirmation' },
];

function Field({
  label,
  value,
  onChange,
  textarea = false,
  rows = 2,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  textarea?: boolean;
  rows?: number;
  placeholder?: string;
}) {
  if (textarea) {
    return (
      <div>
        <label className={labelClass}>{label}</label>
        <textarea
          rows={rows}
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className={textareaClass}
        />
      </div>
    );
  }
  return (
    <Input
      label={label}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

export function StorePagesEditor() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<SectionKey>('shop');
  const [saving, setSaving] = useState<SectionKey | null>(null);

  const [shop, setShop] = useState<ShopContent>(DEFAULT_SHOP_CONTENT);
  const [product, setProduct] = useState<ProductContent>(DEFAULT_PRODUCT_CONTENT);
  const [cart, setCart] = useState<CartContent>(DEFAULT_CART_CONTENT);
  const [checkout, setCheckout] = useState<CheckoutContent>(DEFAULT_CHECKOUT_CONTENT);
  const [order, setOrder] = useState<OrderContent>(DEFAULT_ORDER_CONTENT);

  const load = useCallback(async () => {
    const draftShop = readDraft<ShopContent>(DRAFT_KEYS.shop);
    const draftProduct = readDraft<ProductContent>(DRAFT_KEYS.product);
    const draftCart = readDraft<CartContent>(DRAFT_KEYS.cart);
    const draftCheckout = readDraft<CheckoutContent>(DRAFT_KEYS.checkout);
    const draftOrder = readDraft<OrderContent>(DRAFT_KEYS.order);

    if (!isSupabaseConfigured()) {
      if (draftShop) setShop(draftShop);
      if (draftProduct) setProduct(draftProduct);
      if (draftCart) setCart(draftCart);
      if (draftCheckout) setCheckout(draftCheckout);
      if (draftOrder) setOrder(draftOrder);
      setLoading(false);
      return;
    }
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('page_content')
        .select('slug, content')
        .in('slug', ['shop', 'product', 'cart', 'checkout', 'order']);
      if (error) throw error;
      const bySlug = new Map(
        ((data ?? []) as Array<{ slug: string; content: unknown }>).map((row) => [
          row.slug,
          row.content,
        ])
      );
      setShop(
        draftShop ?? mergePageContent<ShopContent>(DEFAULT_SHOP_CONTENT, bySlug.get('shop') ?? null)
      );
      setProduct(
        draftProduct ??
          mergePageContent<ProductContent>(DEFAULT_PRODUCT_CONTENT, bySlug.get('product') ?? null)
      );
      setCart(
        draftCart ??
          mergePageContent<CartContent>(DEFAULT_CART_CONTENT, bySlug.get('cart') ?? null)
      );
      setCheckout(
        draftCheckout ??
          mergePageContent<CheckoutContent>(
            DEFAULT_CHECKOUT_CONTENT,
            bySlug.get('checkout') ?? null
          )
      );
      setOrder(
        draftOrder ??
          mergePageContent<OrderContent>(DEFAULT_ORDER_CONTENT, bySlug.get('order') ?? null)
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load storefront copy', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const shopAuto = useAutoSave<ShopContent>({
    storageKey: DRAFT_KEYS.shop,
    value: shop,
    enabled: !loading,
    save: (value) => savePageContent('shop', 'Shop Pages', value),
  });
  const productAuto = useAutoSave<ProductContent>({
    storageKey: DRAFT_KEYS.product,
    value: product,
    enabled: !loading,
    save: (value) => savePageContent('product', 'Product Page', value),
  });
  const cartAuto = useAutoSave<CartContent>({
    storageKey: DRAFT_KEYS.cart,
    value: cart,
    enabled: !loading,
    save: (value) => savePageContent('cart', 'Cart Page', value),
  });
  const checkoutAuto = useAutoSave<CheckoutContent>({
    storageKey: DRAFT_KEYS.checkout,
    value: checkout,
    enabled: !loading,
    save: (value) => savePageContent('checkout', 'Checkout', value),
  });
  const orderAuto = useAutoSave<OrderContent>({
    storageKey: DRAFT_KEYS.order,
    value: order,
    enabled: !loading,
    save: (value) => savePageContent('order', 'Order Pages', value),
  });

  const saveSection = async (
    key: SectionKey,
    title: string,
    auto: UseAutoSaveResult
  ) => {
    setSaving(key);
    try {
      const ok = await auto.saveNow();
      if (ok) showToast(`${title} saved`, 'success');
    } finally {
      setSaving(null);
    }
  };

  const saveButton = (key: SectionKey, title: string, auto: UseAutoSaveResult) => (
    <div className="flex flex-col items-end gap-1.5">
      <Button
        type="button"
        variant="primary"
        isLoading={saving === key}
        onClick={() => void saveSection(key, title, auto)}
      >
        <Save className="w-4 h-4" />
        Save {title}
      </Button>
      <AutoSaveStatus status={auto.status} error={auto.error} onRetry={() => void auto.saveNow()} />
    </div>
  );

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-border-subtle shadow-card p-10 text-center text-[14px] text-text-secondary">
        Loading storefront copyâ€¦
      </div>
    );
  }

  const setShopField = <K extends keyof ShopContent>(key: K, value: ShopContent[K]) =>
    setShop((prev) => ({ ...prev, [key]: value }));
  const setProductField = <K extends keyof ProductContent>(key: K, value: ProductContent[K]) =>
    setProduct((prev) => ({ ...prev, [key]: value }));
  const setCartField = <K extends keyof CartContent>(key: K, value: CartContent[K]) =>
    setCart((prev) => ({ ...prev, [key]: value }));
  const setCheckoutField = <K extends keyof CheckoutContent>(
    key: K,
    value: CheckoutContent[K]
  ) => setCheckout((prev) => ({ ...prev, [key]: value }));
  const setOrderField = <K extends keyof OrderContent>(key: K, value: OrderContent[K]) =>
    setOrder((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-1 bg-white border border-border-subtle rounded-lg p-1 w-fit">
        {SECTIONS.map((section) => (
          <button
            key={section.key}
            type="button"
            onClick={() => setActive(section.key)}
            className={`px-4 py-2 rounded-md text-[13px] font-medium transition-colors cursor-pointer ${
              active === section.key
                ? 'bg-royal_purple text-white'
                : 'text-text-secondary hover:text-text-primary hover:bg-royal_purple-soft'
            }`}
          >
            {section.label}
          </button>
        ))}
      </div>

      {active === 'shop' && (
        <section className={cardClass}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-[22px] font-bold text-text-primary">Shop, Deals &amp; Categories Pages</h2>
              <p className="text-[13px] text-text-secondary">
                Headings, breadcrumbs, result counts and empty-state copy for product listings, search, deals and the categories page.
              </p>
            </div>
            {saveButton('shop', 'Shop Pages', shopAuto)}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="All Products Title" value={shop.allProductsTitle} onChange={(v) => setShopField('allProductsTitle', v)} />
            <Field label="Shop Breadcrumb Label" value={shop.shopBreadcrumb} onChange={(v) => setShopField('shopBreadcrumb', v)} />
            <Field label="All Products Breadcrumb" value={shop.allProductsBreadcrumb} onChange={(v) => setShopField('allProductsBreadcrumb', v)} />
            <Field label="Deals Title" value={shop.dealsTitle} onChange={(v) => setShopField('dealsTitle', v)} />
            <Field label="Deals Breadcrumb" value={shop.dealsBreadcrumb} onChange={(v) => setShopField('dealsBreadcrumb', v)} />
            <Field label="Search Title Prefix" value={shop.searchTitlePrefix} onChange={(v) => setShopField('searchTitlePrefix', v)} placeholder="Search results for" />
            <Field label="Search Breadcrumb Prefix" value={shop.searchBreadcrumbPrefix} onChange={(v) => setShopField('searchBreadcrumbPrefix', v)} placeholder="Search:" />
            <Field label="Empty Title" value={shop.emptyTitle} onChange={(v) => setShopField('emptyTitle', v)} />
            <Field label="Clear Filters Label" value={shop.clearFiltersLabel} onChange={(v) => setShopField('clearFiltersLabel', v)} />
            <Field label="Browse Categories Label" value={shop.browseCategoriesLabel} onChange={(v) => setShopField('browseCategoriesLabel', v)} />
            <Field label="Result Count Singular" value={shop.resultsSingular} onChange={(v) => setShopField('resultsSingular', v)} placeholder="product found" />
            <Field label="Result Count Plural" value={shop.resultsPlural} onChange={(v) => setShopField('resultsPlural', v)} placeholder="products found" />
          </div>
          <Field label="Empty State Body" textarea value={shop.emptyBody} onChange={(v) => setShopField('emptyBody', v)} />

          <div className="space-y-4 pt-4 border-t border-border-subtle">
            <h3 className="font-display text-[18px] font-bold text-text-primary">Categories Page</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Eyebrow" value={shop.categoriesPage.eyebrow} onChange={(v) => setShopField('categoriesPage', { ...shop.categoriesPage, eyebrow: v })} />
              <Field label="Title" value={shop.categoriesPage.title} onChange={(v) => setShopField('categoriesPage', { ...shop.categoriesPage, title: v })} />
              <Field label="Product Count Singular" value={shop.categoriesPage.productSingular} onChange={(v) => setShopField('categoriesPage', { ...shop.categoriesPage, productSingular: v })} />
              <Field label="Product Count Plural" value={shop.categoriesPage.productPlural} onChange={(v) => setShopField('categoriesPage', { ...shop.categoriesPage, productPlural: v })} />
              <Field label="Card Link Label Prefix" value={shop.categoriesPage.browseLabel} onChange={(v) => setShopField('categoriesPage', { ...shop.categoriesPage, browseLabel: v })} />
              <Field label="Empty State Text" value={shop.categoriesPage.emptyText} onChange={(v) => setShopField('categoriesPage', { ...shop.categoriesPage, emptyText: v })} />
            </div>
            <Field label="Intro Text" textarea value={shop.categoriesPage.intro} onChange={(v) => setShopField('categoriesPage', { ...shop.categoriesPage, intro: v })} />
          </div>
        </section>
      )}

      {active === 'product' && (
        <section className={cardClass}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-[22px] font-bold text-text-primary">Product Page Labels</h2>
              <p className="text-[13px] text-text-secondary">
                Section headings, buttons, notes and empty-state text on product detail pages. Product-specific data (title, description, specs, warranty) is edited per product.
              </p>
            </div>
            {saveButton('product', 'Product Page', productAuto)}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Breadcrumb Shop Label" value={product.breadcrumbShopLabel} onChange={(v) => setProductField('breadcrumbShopLabel', v)} />
            <Field label="Image Fallback Text" value={product.imageFallbackText} onChange={(v) => setProductField('imageFallbackText', v)} />
            <Field label="Quantity Label" value={product.quantityLabel} onChange={(v) => setProductField('quantityLabel', v)} />
            <Field label="Add to Cart Label" value={product.addToCartLabel} onChange={(v) => setProductField('addToCartLabel', v)} />
            <Field label="Buy Now Label" value={product.buyNowLabel} onChange={(v) => setProductField('buyNowLabel', v)} />
            <Field label="Out of Stock Label" value={product.outOfStockLabel} onChange={(v) => setProductField('outOfStockLabel', v)} />
            <Field label="WhatsApp Enquiry Label" value={product.whatsappEnquiryLabel} onChange={(v) => setProductField('whatsappEnquiryLabel', v)} />
            <Field label="Secure Checkout Note" value={product.secureNote} onChange={(v) => setProductField('secureNote', v)} />
            <Field label="Delivery Note" value={product.deliveryNote} onChange={(v) => setProductField('deliveryNote', v)} />
            <Field label="Overview Title" value={product.overviewTitle} onChange={(v) => setProductField('overviewTitle', v)} />
            <Field label="Use Cases Title" value={product.useCasesTitle} onChange={(v) => setProductField('useCasesTitle', v)} />
            <Field label="Key Features Title" value={product.featuresTitle} onChange={(v) => setProductField('featuresTitle', v)} />
            <Field label="Technical Specs Title" value={product.specsTitle} onChange={(v) => setProductField('specsTitle', v)} />
            <Field label="Compatibility Title" value={product.compatibilityTitle} onChange={(v) => setProductField('compatibilityTitle', v)} />
            <Field label="What's in the Box Title" value={product.boxTitle} onChange={(v) => setProductField('boxTitle', v)} />
            <Field label="Reviews Title" value={product.reviewsTitle} onChange={(v) => setProductField('reviewsTitle', v)} />
            <Field label="No Reviews Summary" value={product.noReviewsYet} onChange={(v) => setProductField('noReviewsYet', v)} />
            <Field label="Write Review Title" value={product.writeReviewTitle} onChange={(v) => setProductField('writeReviewTitle', v)} />
            <Field label="Submit Review Button" value={product.submitReviewLabel} onChange={(v) => setProductField('submitReviewLabel', v)} />
            <Field label="Sign-in Prompt" value={product.signInPrompt} onChange={(v) => setProductField('signInPrompt', v)} placeholder="Please sign in to submit a review." />
            <Field label="Warranty Section Title" value={product.warrantyTitle} onChange={(v) => setProductField('warrantyTitle', v)} />
            <Field label="Warranty Policy Link Label" value={product.warrantyLinkLabel} onChange={(v) => setProductField('warrantyLinkLabel', v)} />
            <Field label="Delivery Section Title" value={product.deliveryTitle} onChange={(v) => setProductField('deliveryTitle', v)} />
            <Field label="Shipping Policy Link Label" value={product.deliveryLinkLabel} onChange={(v) => setProductField('deliveryLinkLabel', v)} />
            <Field label="Payment Section Title" value={product.paymentTitle} onChange={(v) => setProductField('paymentTitle', v)} />
            <Field label="Related Eyebrow" value={product.relatedEyebrow} onChange={(v) => setProductField('relatedEyebrow', v)} />
            <Field label="Related Title" value={product.relatedTitle} onChange={(v) => setProductField('relatedTitle', v)} />
            <Field label="Related Link Label" value={product.relatedLinkLabel} onChange={(v) => setProductField('relatedLinkLabel', v)} />
          </div>
          <Field label="Overview Empty Text" textarea value={product.overviewEmpty} onChange={(v) => setProductField('overviewEmpty', v)} />
          <Field label="Reviews Empty Text" textarea value={product.reviewsEmpty} onChange={(v) => setProductField('reviewsEmpty', v)} />
          <Field label="Warranty Fallback Text" textarea value={product.warrantyDefault} onChange={(v) => setProductField('warrantyDefault', v)} />
          <Field label="Delivery Fallback Text" textarea value={product.deliveryDefault} onChange={(v) => setProductField('deliveryDefault', v)} />

          <div className="space-y-3 pt-4 border-t border-border-subtle">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-[18px] font-bold text-text-primary">Payment &amp; Support Points</h3>
                <p className="text-[12px] text-text-secondary">
                  Use <code>{'{phone}'}</code> in a point to display the phone number from settings.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setProductField('paymentPoints', [...product.paymentPoints, 'New point'])
                }
                className={addBtnClass}
              >
                <Plus className="w-3.5 h-3.5" /> Add point
              </button>
            </div>
            {product.paymentPoints.map((point, idx) => (
              <div key={idx} className="flex items-end gap-2">
                <div className="flex-1">
                  <Field
                    label={`Point ${idx + 1}`}
                    value={point}
                    onChange={(v) =>
                      setProductField(
                        'paymentPoints',
                        product.paymentPoints.map((p, i) => (i === idx ? v : p))
                      )
                    }
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setProductField(
                      'paymentPoints',
                      product.paymentPoints.filter((_, i) => i !== idx)
                    )
                  }
                  className={iconBtnClass}
                  title="Remove point"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {active === 'cart' && (
        <section className={cardClass}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-[22px] font-bold text-text-primary">Cart Page</h2>
              <p className="text-[13px] text-text-secondary">Shopping cart headings, empty state and summary copy.</p>
            </div>
            {saveButton('cart', 'Cart Page', cartAuto)}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Page Title" value={cart.title} onChange={(v) => setCartField('title', v)} />
            <Field label="Empty State Title" value={cart.emptyTitle} onChange={(v) => setCartField('emptyTitle', v)} />
            <Field label="Empty State Button" value={cart.emptyCta} onChange={(v) => setCartField('emptyCta', v)} />
            <Field label="Continue Shopping Label" value={cart.continueLabel} onChange={(v) => setCartField('continueLabel', v)} />
            <Field label="Summary Title" value={cart.summaryTitle} onChange={(v) => setCartField('summaryTitle', v)} />
            <Field label="Coupon Input Placeholder" value={cart.couponPlaceholder} onChange={(v) => setCartField('couponPlaceholder', v)} />
          </div>
          <Field label="Empty State Body" textarea value={cart.emptyBody} onChange={(v) => setCartField('emptyBody', v)} />
          <Field label="Checkout Notice" textarea value={cart.notice} onChange={(v) => setCartField('notice', v)} />
        </section>
      )}

      {active === 'checkout' && (
        <section className={cardClass}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-[22px] font-bold text-text-primary">Checkout Page</h2>
              <p className="text-[13px] text-text-secondary">
                Checkout headings, step labels, payment notices and summary notes. Bank details and payment keys are configured in Brand &amp; Settings.
              </p>
            </div>
            {saveButton('checkout', 'Checkout', checkoutAuto)}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Page Title" value={checkout.title} onChange={(v) => setCheckoutField('title', v)} />
            <Field label="Account Note" value={checkout.accountNote} onChange={(v) => setCheckoutField('accountNote', v)} />
            <Field label="Guest Note" value={checkout.guestNote} onChange={(v) => setCheckoutField('guestNote', v)} />
            <Field label="Delivery Step Label" value={checkout.deliveryStepLabel} onChange={(v) => setCheckoutField('deliveryStepLabel', v)} />
            <Field label="Payment Step Label" value={checkout.paymentStepLabel} onChange={(v) => setCheckoutField('paymentStepLabel', v)} />
            <Field label="Contact Section Title" value={checkout.contactTitle} onChange={(v) => setCheckoutField('contactTitle', v)} />
            <Field label="Payment Section Title" value={checkout.paymentTitle} onChange={(v) => setCheckoutField('paymentTitle', v)} />
            <Field label="No Payment Methods Title" value={checkout.noPaymentsTitle} onChange={(v) => setCheckoutField('noPaymentsTitle', v)} />
            <Field label="Bank Transfer Box Title" value={checkout.bankTransferDetailsTitle} onChange={(v) => setCheckoutField('bankTransferDetailsTitle', v)} />
            <Field label="Summary Title" value={checkout.summaryTitle} onChange={(v) => setCheckoutField('summaryTitle', v)} />
            <Field label="Pickup Label" value={checkout.pickupLabel} onChange={(v) => setCheckoutField('pickupLabel', v)} />
            <Field label="Empty Title" value={checkout.emptyTitle} onChange={(v) => setCheckoutField('emptyTitle', v)} />
            <Field label="Empty State Button" value={checkout.emptyCta} onChange={(v) => setCheckoutField('emptyCta', v)} />
          </div>
          <Field label="Empty State Body" textarea value={checkout.emptyBody} onChange={(v) => setCheckoutField('emptyBody', v)} />
          <Field label="Contact Section Intro" textarea value={checkout.contactBody} onChange={(v) => setCheckoutField('contactBody', v)} />
          <Field label="Payment Section Intro" textarea value={checkout.paymentBody} onChange={(v) => setCheckoutField('paymentBody', v)} />
          <Field label="No Payment Methods Body" textarea value={checkout.noPaymentsBody} onChange={(v) => setCheckoutField('noPaymentsBody', v)} />
          <Field label="Bank Transfer Note" textarea value={checkout.bankTransferNote} onChange={(v) => setCheckoutField('bankTransferNote', v)} />
          <Field label="Bank Transfer Pending Note" textarea value={checkout.bankTransferPendingNote} onChange={(v) => setCheckoutField('bankTransferPendingNote', v)} />
          <Field label="Gateway Pending Note" textarea value={checkout.gatewayPendingNote} onChange={(v) => setCheckoutField('gatewayPendingNote', v)} />
          <Field label="Order Summary Note" textarea value={checkout.totalNote} onChange={(v) => setCheckoutField('totalNote', v)} />
        </section>
      )}

      {active === 'order' && (
        <section className={cardClass}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-[22px] font-bold text-text-primary">Order Tracking &amp; Confirmation</h2>
              <p className="text-[13px] text-text-secondary">
                Copy for order lookup, access notices, payment status messages and confirmation sections.
              </p>
            </div>
            {saveButton('order', 'Order Pages', orderAuto)}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Lookup Title" value={order.lookupTitle} onChange={(v) => setOrderField('lookupTitle', v)} />
            <Field label="Lookup Account Prompt" value={order.lookupAccountPrompt} onChange={(v) => setOrderField('lookupAccountPrompt', v)} />
            <Field label="Lookup Account Link Label" value={order.lookupAccountLinkLabel} onChange={(v) => setOrderField('lookupAccountLinkLabel', v)} />
            <Field label="Access Title" value={order.accessTitle} onChange={(v) => setOrderField('accessTitle', v)} />
            <Field label="Access Track Button" value={order.accessTrackLabel} onChange={(v) => setOrderField('accessTrackLabel', v)} />
            <Field label="Access Contact Button" value={order.accessContactLabel} onChange={(v) => setOrderField('accessContactLabel', v)} />
            <Field label="Paid Title" value={order.paidTitle} onChange={(v) => setOrderField('paidTitle', v)} />
            <Field label="Failed Title" value={order.failedTitle} onChange={(v) => setOrderField('failedTitle', v)} />
            <Field label="Bank Transfer Received Title" value={order.bankTransferReceivedTitle} onChange={(v) => setOrderField('bankTransferReceivedTitle', v)} />
            <Field label="Gateway Pending Title" value={order.gatewayPendingTitle} onChange={(v) => setOrderField('gatewayPendingTitle', v)} />
            <Field label="Payment Verification Title" value={order.paymentVerificationTitle} onChange={(v) => setOrderField('paymentVerificationTitle', v)} />
            <Field label="Bank Details Title" value={order.bankTransferDetailsTitle} onChange={(v) => setOrderField('bankTransferDetailsTitle', v)} />
            <Field label="Progress Section Title" value={order.progressTitle} onChange={(v) => setOrderField('progressTitle', v)} />
            <Field label="Progress Empty Text" value={order.progressEmpty} onChange={(v) => setOrderField('progressEmpty', v)} />
            <Field label="Delivery Section Title" value={order.deliveryTitle} onChange={(v) => setOrderField('deliveryTitle', v)} />
            <Field label="Summary Section Title" value={order.summaryTitle} onChange={(v) => setOrderField('summaryTitle', v)} />
            <Field label="Help Title" value={order.helpTitle} onChange={(v) => setOrderField('helpTitle', v)} />
            <Field label="Help Body" value={order.helpBody} onChange={(v) => setOrderField('helpBody', v)} />
            <Field label="Help WhatsApp Label" value={order.helpWhatsappLabel} onChange={(v) => setOrderField('helpWhatsappLabel', v)} />
            <Field label="Help Track Link Label" value={order.helpTrackLabel} onChange={(v) => setOrderField('helpTrackLabel', v)} />
          </div>
          <Field label="Lookup Intro" textarea value={order.lookupIntro} onChange={(v) => setOrderField('lookupIntro', v)} />
          <Field label="Access Body" textarea value={order.accessBody} onChange={(v) => setOrderField('accessBody', v)} />
          <Field label="Paid Body" textarea value={order.paidBody} onChange={(v) => setOrderField('paidBody', v)} />
          <Field label="Failed Body" textarea value={order.failedBody} onChange={(v) => setOrderField('failedBody', v)} />
          <Field label="Bank Transfer Received Body" textarea value={order.bankTransferReceivedBody} onChange={(v) => setOrderField('bankTransferReceivedBody', v)} />
          <Field label="Gateway Pending Body" textarea value={order.gatewayPendingBody} onChange={(v) => setOrderField('gatewayPendingBody', v)} />
          <Field label="Payment Verification Body" textarea value={order.paymentVerificationBody} onChange={(v) => setOrderField('paymentVerificationBody', v)} />
          <Field label="Bank Details Fallback Body" textarea value={order.bankTransferFallbackBody} onChange={(v) => setOrderField('bankTransferFallbackBody', v)} />

          <div className="space-y-4 pt-4 border-t border-border-subtle">
            <h3 className="font-display text-[18px] font-bold text-text-primary">Order Lookup Form</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Order Number Label" value={order.lookupOrderLabel} onChange={(v) => setOrderField('lookupOrderLabel', v)} />
              <Field label="Order Number Placeholder" value={order.lookupOrderPlaceholder} onChange={(v) => setOrderField('lookupOrderPlaceholder', v)} />
              <Field label="Email Field Label" value={order.lookupEmailLabel} onChange={(v) => setOrderField('lookupEmailLabel', v)} />
              <Field label="Email Placeholder" value={order.lookupEmailPlaceholder} onChange={(v) => setOrderField('lookupEmailPlaceholder', v)} />
              <Field label="Submit Button Label" value={order.lookupButton} onChange={(v) => setOrderField('lookupButton', v)} />
              <Field label="Loading Label" value={order.lookupLoading} onChange={(v) => setOrderField('lookupLoading', v)} />
              <Field label="Not Found Error" value={order.lookupNotFoundError} onChange={(v) => setOrderField('lookupNotFoundError', v)} />
            </div>
            <Field label="Privacy Note" textarea value={order.lookupPrivacyNote} onChange={(v) => setOrderField('lookupPrivacyNote', v)} />
          </div>

          <div className="space-y-4 pt-4 border-t border-border-subtle">
            <h3 className="font-display text-[18px] font-bold text-text-primary">Payment Verification Button</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Button Label" value={order.verifyButton} onChange={(v) => setOrderField('verifyButton', v)} />
              <Field label="Checking Label" value={order.verifyChecking} onChange={(v) => setOrderField('verifyChecking', v)} />
              <Field label="Confirmed Message" value={order.verifyConfirmedMessage} onChange={(v) => setOrderField('verifyConfirmedMessage', v)} />
              <Field label="Pending Message" value={order.verifyPendingMessage} onChange={(v) => setOrderField('verifyPendingMessage', v)} />
            </div>
          </div>

          <div className="space-y-4 pt-4 border-t border-border-subtle">
            <h3 className="font-display text-[18px] font-bold text-text-primary">Bank Transfer Submission Form</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Form Title" value={order.bankFormTitle} onChange={(v) => setOrderField('bankFormTitle', v)} />
              <Field label="Payer Name Label" value={order.bankPayerLabel} onChange={(v) => setOrderField('bankPayerLabel', v)} />
              <Field label="Payer Name Placeholder" value={order.bankPayerPlaceholder} onChange={(v) => setOrderField('bankPayerPlaceholder', v)} />
              <Field label="Reference Label" value={order.bankRefLabel} onChange={(v) => setOrderField('bankRefLabel', v)} />
              <Field label="Reference Placeholder" value={order.bankRefPlaceholder} onChange={(v) => setOrderField('bankRefPlaceholder', v)} />
              <Field label="Receipt Link Label" value={order.bankProofLabel} onChange={(v) => setOrderField('bankProofLabel', v)} />
              <Field label="Receipt Link Placeholder" value={order.bankProofPlaceholder} onChange={(v) => setOrderField('bankProofPlaceholder', v)} />
              <Field label="Note Label" value={order.bankNoteLabel} onChange={(v) => setOrderField('bankNoteLabel', v)} />
              <Field label="Note Placeholder" value={order.bankNotePlaceholder} onChange={(v) => setOrderField('bankNotePlaceholder', v)} />
              <Field label="Submit Button Label" value={order.bankSubmitLabel} onChange={(v) => setOrderField('bankSubmitLabel', v)} />
              <Field label="Submitted Title" value={order.bankReceivedTitle} onChange={(v) => setOrderField('bankReceivedTitle', v)} />
              <Field label="Submitted Body" value={order.bankReceivedBody} onChange={(v) => setOrderField('bankReceivedBody', v)} />
            </div>
            <Field label="Receipt Link Note" textarea value={order.bankProofNote} onChange={(v) => setOrderField('bankProofNote', v)} />
          </div>
        </section>
      )}
    </div>
  );
}
