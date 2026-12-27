import {
  DEFAULT_ABOUT_CONTENT,
  DEFAULT_CART_CONTENT,
  DEFAULT_CHECKOUT_CONTENT,
  DEFAULT_CONTACT_CONTENT,
  DEFAULT_FAQ_CONTENT,
  DEFAULT_FOOTER_CONTENT,
  DEFAULT_NAVIGATION_CONTENT,
  DEFAULT_ORDER_CONTENT,
  DEFAULT_POLICIES_CONTENT,
  DEFAULT_PRODUCT_CONTENT,
  DEFAULT_SHOP_CONTENT,
  mergePageContent,
  type AboutContent,
  type CartContent,
  type CheckoutContent,
  type ContactContent,
  type FaqContent,
  type FooterContent,
  type NavigationContent,
  type OrderContent,
  type PoliciesContent,
  type ProductContent,
  type ShopContent,
} from '@/lib/storefront-content';
import { DEFAULT_SITE_SETTINGS } from '@/lib/fallback-data';
import type { SiteSettings } from '@/types';

/* -------------------------------------------------------------------------- */
/* Generic field schema types                                                 */
/* -------------------------------------------------------------------------- */

export type SiteFieldKind =
  | 'text'
  | 'textarea'
  | 'url'
  | 'image'
  | 'color'
  | 'boolean'
  | 'number'
  | 'select'
  | 'string-list'
  | 'link-list'
  | 'object-list'
  /* Homepage-only rich list editors */
  | 'trust-badges'
  | 'solutions'
  | 'why-items';

export interface SiteFieldDef {
  /** Dot path inside the page content, e.g. "categoriesPage.title". */
  path: string;
  label: string;
  kind: SiteFieldKind;
  placeholder?: string;
  hint?: string;
  rows?: number;
  options?: Array<{ value: string; label: string }>;
  /** For object-list fields: label for each item, e.g. "Question". */
  itemLabel?: string;
  /** For object-list fields: template for a newly added item. */
  addItem?: Record<string, unknown>;
  /** For object-list fields: relative item property definitions. */
  fields?: SiteFieldDef[];
  /** For object-list fields: max number of items allowed (optional). */
  maxItems?: number;
}

export interface SiteFieldGroup {
  title: string;
  hint?: string;
  fields: SiteFieldDef[];
  collapsible?: boolean;
}

export interface SitePageSchema {
  groups: SiteFieldGroup[];
}

/* -------------------------------------------------------------------------- */
/* Page identities                                                            */
/* -------------------------------------------------------------------------- */

export type SiteContentSlug =
  | 'shop'
  | 'product'
  | 'cart'
  | 'checkout'
  | 'order'
  | 'about'
  | 'faq'
  | 'contact'
  | 'policies'
  | 'navigation'
  | 'footer';

export type SitePageId = 'home' | SiteContentSlug | 'settings';

export type SitePageGroup = 'Main pages' | 'Storefront pages' | 'Global sections' | 'Settings';

export interface SitePageDef {
  id: SitePageId;
  /** Short label shown in the page switcher / toolbar. */
  label: string;
  /** Extra context shown in the inspector header. */
  description: string;
  group: SitePageGroup;
  icon: 'home' | 'shop' | 'tag' | 'cart' | 'card' | 'truck' | 'info' | 'help' | 'mail' | 'shield' | 'menu' | 'footer' | 'settings';
  /** `page_content.slug`; null for site settings. */
  contentSlug: SiteContentSlug | 'home' | null;
  /** `page_content.title` used when saving; null for settings. */
  saveTitle: string | null;
  /** Shared with the matching classic editor so drafts survive switching tools. */
  draftKey: string;
  /** Live storefront URL. `:slug` is replaced with the sample product slug. */
  livePath: string;
  /** Generic schema for content/settings pages (homepage uses its own inspector). */
  schema: SitePageSchema;
  /** Normalizes stored/draft JSON into the page content shape. */
  normalize: (raw: unknown) => unknown;
}

/* -------------------------------------------------------------------------- */
/* Label dictionaries                                                         */
/* -------------------------------------------------------------------------- */

function humanize(key: string): string {
  return key
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^./, (c) => c.toUpperCase());
}

const FIELD_LABELS: Record<string, string> = {
  // Generic
  eyebrow: 'Eyebrow label',
  title: 'Title',
  subtitle: 'Subtitle',
  intro: 'Intro text',
  body: 'Body text',
  description: 'Description',
  heading: 'Heading',
  text: 'Text',
  label: 'Label',
  href: 'Link URL',
  updated: 'Last updated text',
  emptyText: 'Empty state text',
  emptyBody: 'Empty state body',
  image_url: 'Image URL',
  image_alt: 'Image alt text',
  q: 'Question',
  a: 'Answer',
  sections: 'Sections',
  values: 'Values',
  items: 'Items',
  links: 'Links',

  // Shop
  allProductsTitle: 'All products title',
  allProductsBreadcrumb: 'All products breadcrumb label',
  shopBreadcrumb: 'Shop breadcrumb label',
  dealsTitle: 'Deals title',
  dealsBreadcrumb: 'Deals breadcrumb label',
  searchTitlePrefix: 'Search title prefix',
  searchBreadcrumbPrefix: 'Search breadcrumb prefix',
  emptyTitle: 'Empty state title',
  clearFiltersLabel: 'Clear filters button label',
  browseCategoriesLabel: 'Browse categories button label',
  resultsSingular: 'Results label (singular)',
  resultsPlural: 'Results label (plural)',
  categoriesPage: 'Categories page',
  productSingular: 'Category product label (singular)',
  productPlural: 'Category product label (plural)',
  browseLabel: 'Category browse link label',

  // Product
  breadcrumbShopLabel: 'Shop breadcrumb label',
  imageFallbackText: 'Image fallback text',
  quantityLabel: 'Quantity label',
  addToCartLabel: 'Add to cart button label',
  buyNowLabel: 'Buy now button label',
  outOfStockLabel: 'Out of stock button label',
  whatsappEnquiryLabel: 'WhatsApp enquiry button label',
  secureNote: 'Secure checkout note',
  deliveryNote: 'Delivery note',
  overviewTitle: 'Overview heading',
  overviewEmpty: 'Overview empty text',
  useCasesTitle: 'Use cases heading',
  featuresTitle: 'Features heading',
  specsTitle: 'Specifications heading',
  compatibilityTitle: 'Compatibility heading',
  boxTitle: 'What’s in the box heading',
  reviewsTitle: 'Reviews heading',
  reviewsEmpty: 'Reviews empty text',
  writeReviewTitle: 'Write a review heading',
  noReviewsYet: 'No reviews short text',
  signInPrompt: 'Sign in prompt',
  submitReviewLabel: 'Submit review button label',
  warrantyTitle: 'Warranty heading',
  warrantyDefault: 'Warranty default text',
  warrantyLinkLabel: 'Warranty policy link label',
  deliveryTitle: 'Delivery heading',
  deliveryDefault: 'Delivery default text',
  deliveryLinkLabel: 'Shipping policy link label',
  paymentTitle: 'Payment heading',
  paymentPoints: 'Payment bullet points',
  relatedEyebrow: 'Related products eyebrow',
  relatedTitle: 'Related products heading',
  relatedLinkLabel: 'Related products link label',

  // Cart
  emptyCta: 'Empty cart button label',
  continueLabel: 'Continue shopping link label',
  summaryTitle: 'Summary heading',
  couponPlaceholder: 'Coupon input placeholder',
  notice: 'Cart notice',

  // Checkout
  accountNote: 'Signed-in account note',
  guestNote: 'Guest checkout note',
  deliveryStepLabel: 'Delivery step label',
  paymentStepLabel: 'Payment step label',
  contactTitle: 'Contact section heading',
  contactBody: 'Contact section body',
  paymentBody: 'Payment section body',
  noPaymentsTitle: 'No payment methods heading',
  noPaymentsBody: 'No payment methods body',
  bankTransferDetailsTitle: 'Bank transfer details heading',
  bankTransferNote: 'Bank transfer note',
  bankTransferPendingNote: 'Bank transfer pending note',
  gatewayPendingNote: 'Gateway pending note',
  payOnDeliveryNote: 'Pay on delivery description',
  payOnDeliveryFormTitle: 'Pay on delivery form heading',
  payOnDeliveryFormBody: 'Pay on delivery form body',
  payOnDeliveryAmountLabel: 'Pay on delivery amount label',
  payOnDeliverySubmitLabel: 'Pay on delivery submit button label',
  payOnDeliveryFormNote: 'Pay on delivery form note',
  totalNote: 'Order total note',
  pickupLabel: 'Pickup shipping label',

  // Order
  lookupTitle: 'Lookup page title',
  lookupIntro: 'Lookup page intro',
  lookupOrderLabel: 'Order number field label',
  lookupOrderPlaceholder: 'Order number placeholder',
  lookupEmailLabel: 'Email field label',
  lookupEmailPlaceholder: 'Email placeholder',
  lookupButton: 'Track order button label',
  lookupLoading: 'Track order loading text',
  lookupPrivacyNote: 'Lookup privacy note',
  lookupNotFoundError: 'Order not found error',
  verifyButton: 'Verify payment button label',
  verifyChecking: 'Verifying payment text',
  verifyConfirmedMessage: 'Payment confirmed message',
  verifyPendingMessage: 'Payment pending message',
  bankFormTitle: 'Bank transfer form heading',
  bankPayerLabel: 'Payer name label',
  bankPayerPlaceholder: 'Payer name placeholder',
  bankRefLabel: 'Transfer reference label',
  bankRefPlaceholder: 'Transfer reference placeholder',
  bankProofLabel: 'Receipt link label',
  bankProofPlaceholder: 'Receipt link placeholder',
  bankProofNote: 'Receipt link note',
  bankNoteLabel: 'Transfer note label',
  bankNotePlaceholder: 'Transfer note placeholder',
  bankSubmitLabel: 'Submit transfer button label',
  bankReceivedTitle: 'Transfer details received heading',
  bankReceivedBody: 'Transfer details received body',
  lookupAccountPrompt: 'Account prompt text',
  lookupAccountLinkLabel: 'Account prompt link label',
  accessTitle: 'Access required heading',
  accessBody: 'Access required body',
  accessTrackLabel: 'Access track order button label',
  accessContactLabel: 'Access contact support button label',
  paidTitle: 'Payment confirmed heading',
  paidBody: 'Payment confirmed body',
  failedTitle: 'Payment failed heading',
  failedBody: 'Payment failed body',
  bankTransferReceivedTitle: 'Bank transfer received heading',
  bankTransferReceivedBody: 'Bank transfer received body',
  gatewayPendingTitle: 'Gateway pending heading',
  gatewayPendingBody: 'Gateway pending body',
  payOnDeliveryTitle: 'Pay on delivery received heading',
  payOnDeliveryBody: 'Pay on delivery received body',
  payOnDeliveryWhatsappLabel: 'Pay on delivery WhatsApp button label',
  paymentVerificationTitle: 'Payment verification heading',
  paymentVerificationBody: 'Payment verification body',
  bankTransferFallbackBody: 'Bank transfer fallback body',
  progressTitle: 'Order progress heading',
  progressEmpty: 'Order progress empty text',
  helpTitle: 'Help heading',
  helpBody: 'Help body',
  helpWhatsappLabel: 'Help WhatsApp button label',
  helpTrackLabel: 'Help track another order label',

  // About
  valuesEyebrow: 'Values eyebrow',
  valuesTitle: 'Values heading',
  ctaTitle: 'Call to action heading',
  ctaBody: 'Call to action body',
  cta_text: 'Primary button label',
  cta_link: 'Primary button link',
  secondaryCtaText: 'Secondary button label',
  secondaryCtaLink: 'Secondary button link',

  // FAQ
  whatsappLabel: 'WhatsApp button label',
  contactLabel: 'Contact button label',

  // Contact
  phoneCardLabel: 'Phone card label',
  whatsappCardLabel: 'WhatsApp card label',
  emailCardLabel: 'Email card label',
  addressCardLabel: 'Address card label',
  formTitle: 'Form heading',
  messageLabel: 'Message field label',
  messagePlaceholder: 'Message placeholder',
  submitLabel: 'Submit button label',
  successTitle: 'Success heading',
  successBody: 'Success body',
  successLinkLabel: 'Success link label',

  // Policies
  sidebarTitle: 'Sidebar heading',
  textBefore: 'Support text before link',
  linkLabel: 'Support link label',
  linkHref: 'Support link URL',
  textAfter: 'Support text after link',

  // Navigation
  ui: 'Header labels',
  viewAllCategories: 'View all categories label',
  shopByCategory: 'Shop by category label',
  signIn: 'Sign in label',
  myAccount: 'My account label',
  wishlist: 'Wishlist label',
  admin: 'Admin label',

  // Footer
  shopTitle: 'Shop column title',
  shopAllLabel: 'Shop all link label',
  companyTitle: 'Company column title',
  companyLinks: 'Company links',
  helpLinks: 'Help & policy links',
  payments: 'Payment badges',
  rightsText: 'Copyright suffix',
};

function labelFor(path: string, key: string, metaLabel?: string): string {
  return metaLabel ?? FIELD_LABELS[path] ?? FIELD_LABELS[key] ?? humanize(key);
}

const TEXTAREA_KEYS = new Set([
  'intro',
  'body',
  'description',
  'note',
  'notice',
  'emptyBody',
  'emptyText',
  'overviewEmpty',
  'reviewsEmpty',
  'warrantyDefault',
  'deliveryDefault',
  'signInPrompt',
  'warrantyDefault',
  'bankTransferInstructions',
  'whatsapp_enquiry_template',
  'payOnDeliveryNote',
  'payOnDeliveryFormBody',
  'payOnDeliveryFormNote',
  'messagePlaceholder',
  'successBody',
  'helpBody',
  'bankFormTitle',
  'bankProofNote',
  'lookupIntro',
  'lookupPrivacyNote',
  'accessBody',
  'paidBody',
  'failedBody',
  'bankTransferReceivedBody',
  'gatewayPendingBody',
  'payOnDeliveryBody',
  'paymentVerificationBody',
  'bankTransferFallbackBody',
  'bankTransferNote',
  'bankTransferPendingNote',
  'gatewayPendingNote',
  'contactBody',
  'paymentBody',
  'noPaymentsBody',
  'noPaymentsTitle',
  'totalNote',
  'helpBody',
  'notice',
  'lookupNotFoundError',
  'subtitle',
  'description',
  'a',
]);

const URL_KEYS = new Set([
  'href',
  'link',
  'announcement_bar_link',
  'cta_link',
  'secondaryCtaLink',
  'primaryHref',
  'secondaryHref',
  'linkHref',
  'social_instagram',
  'social_facebook',
  'social_twitter',
  'social_tiktok',
  'social_youtube',
]);

const IMAGE_KEYS = new Set(['image_url', 'logo_url', 'logo_inverted_url', 'favicon_url']);

/* -------------------------------------------------------------------------- */
/* Schema generation                                                          */
/* -------------------------------------------------------------------------- */

interface FieldMetaOverride extends Partial<Omit<SiteFieldDef, 'path' | 'label' | 'kind'>> {
  label?: string;
  kind?: SiteFieldKind;
  hidden?: boolean;
  itemLabel?: string;
  addItem?: Record<string, unknown>;
  subLabels?: Record<string, string>;
  subKinds?: Record<string, SiteFieldKind>;
}

interface SchemaConfig {
  rootGroupTitle?: string;
  rootGroups?: Array<{ title: string; hint?: string; keys: string[] }>;
  groupTitles?: Record<string, string>;
  groupHints?: Record<string, string>;
  hideGroupTitle?: boolean;
  hiddenKeys?: string[];
  meta?: Record<string, FieldMetaOverride>;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function inferKind(path: string, key: string, value: unknown, meta?: FieldMetaOverride): SiteFieldKind {
  if (meta?.kind) return meta.kind;
  if (Array.isArray(value)) {
    if (value.length > 0 && value.every((item) => typeof item === 'string')) return 'string-list';
    if (
      value.length > 0 &&
      value.every(
        (item) =>
          isPlainObject(item) &&
          Object.keys(item).length === 2 &&
          'label' in item &&
          'href' in item
      )
    ) {
      return 'link-list';
    }
    return 'object-list';
  }
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number') return 'number';
  if (IMAGE_KEYS.has(key) || path.endsWith('image_url')) return 'image';
  if (key.endsWith('color')) return 'color';
  if (URL_KEYS.has(key) || /(href|Link)$/.test(key)) return 'url';
  if (TEXTAREA_KEYS.has(key) || path.includes('successBody')) return 'textarea';
  if (typeof value === 'string' && (value.length > 90 || value.includes('\n'))) return 'textarea';
  return 'text';
}

function makeField(
  path: string,
  key: string,
  value: unknown,
  meta: Record<string, FieldMetaOverride> | undefined,
  fallbackMeta?: FieldMetaOverride
): SiteFieldDef {
  const override = meta?.[path] ?? meta?.[key] ?? fallbackMeta;
  const kind = inferKind(path, key, value, override);
  const field: SiteFieldDef = {
    path,
    label: labelFor(path, key, override?.label),
    kind,
    placeholder: override?.placeholder,
    hint: override?.hint,
    rows: override?.rows,
    options: override?.options,
    itemLabel: override?.itemLabel,
    addItem: override?.addItem,
    maxItems: override?.maxItems,
  };

  if (kind === 'object-list') {
    const items = Array.isArray(value) ? value.filter(isPlainObject) : [];
    const sample = items[0] ?? {};
    field.itemLabel = override?.itemLabel ?? humanize(key).replace(/s$/, '');
    field.fields = Object.keys(sample)
      .filter((subKey) => {
        const subMeta = meta?.[`${path}.${subKey}`] ?? meta?.[subKey];
        return !subMeta?.hidden;
      })
      .map((subKey) => {
        const subPath = `${path}.${subKey}`;
        const subMeta =
          meta?.[subPath] ??
          meta?.[subKey] ??
          ({
            label: override?.subLabels?.[subKey],
            kind: override?.subKinds?.[subKey],
          } as FieldMetaOverride);
        return makeField(subKey, subKey, sample[subKey], meta, subMeta);
      });
  }
  return field;
}

function collectObjectFields(
  obj: Record<string, unknown>,
  basePath: string,
  meta: Record<string, FieldMetaOverride> | undefined
): SiteFieldDef[] {
  const fields: SiteFieldDef[] = [];
  for (const key of Object.keys(obj)) {
    const value = obj[key];
    const path = basePath ? `${basePath}.${key}` : key;
    const override = meta?.[path] ?? meta?.[key];
    if (override?.hidden) continue;
    if (isPlainObject(value)) {
      fields.push(...collectObjectFields(value, path, meta));
    } else {
      fields.push(makeField(path, key, value, meta));
    }
  }
  return fields;
}

/**
 * Builds an inspector schema automatically from a page's default content.
 * Every field in the content shape is covered; field kinds (textarea, URL,
 * image, color, list editors) are inferred or overridden via config.
 */
export function buildSchemaFromDefaults(
  defaults: Record<string, unknown>,
  config: SchemaConfig = {}
): SitePageSchema {
  const hidden = new Set(config.hiddenKeys ?? []);
  const meta = config.meta;
  const groups: SiteFieldGroup[] = [];
  const rootFields: SiteFieldDef[] = [];

  for (const key of Object.keys(defaults)) {
    if (hidden.has(key)) continue;
    const value = defaults[key];
    const path = key;
    const override = meta?.[path] ?? meta?.[key];
    if (override?.hidden) continue;

    if (isPlainObject(value)) {
      const fields = collectObjectFields(value, path, meta);
      if (fields.length === 0) continue;
      groups.push({
        title: config.groupTitles?.[key] ?? humanize(key),
        hint: config.groupHints?.[key],
        fields,
        collapsible: fields.length > 5,
      });
    } else if (Array.isArray(value)) {
      const field = makeField(path, key, value, meta);
      groups.push({
        title: config.groupTitles?.[key] ?? humanize(key),
        hint: config.groupHints?.[key],
        fields: [field],
      });
    } else {
      rootFields.push(makeField(path, key, value, meta));
    }
  }

  if (rootFields.length > 0) {
    if (config.rootGroups && config.rootGroups.length > 0) {
      const used = new Set<string>();
      for (const group of config.rootGroups) {
        const fields = group.keys
          .map((key) => {
            const match = rootFields.find((field) => field.path === key);
            if (match) used.add(key);
            return match;
          })
          .filter((field): field is SiteFieldDef => Boolean(field));
        if (fields.length > 0) {
          groups.unshift({
            title: group.title,
            hint: group.hint,
            fields,
            collapsible: fields.length > 7,
          });
        }
      }
      const leftovers = rootFields.filter((field) => !used.has(field.path));
      if (leftovers.length > 0) {
        groups.unshift({
          title: config.rootGroupTitle ?? 'More copy',
          fields: leftovers,
        });
      }
    } else {
      groups.unshift({
        title: config.rootGroupTitle ?? 'Page copy',
        fields: rootFields,
        collapsible: rootFields.length > 7,
      });
    }
  }

  return { groups };
}

/* -------------------------------------------------------------------------- */
/* Page schema configs                                                        */
/* -------------------------------------------------------------------------- */

const SHOP_SCHEMA = buildSchemaFromDefaults(DEFAULT_SHOP_CONTENT as unknown as Record<string, unknown>, {
  rootGroups: [
    {
      title: 'Page titles & breadcrumbs',
      hint: 'Headings and breadcrumb labels for the shop, deals, search and category pages.',
      keys: [
        'allProductsTitle',
        'allProductsBreadcrumb',
        'shopBreadcrumb',
        'dealsTitle',
        'dealsBreadcrumb',
        'searchTitlePrefix',
        'searchBreadcrumbPrefix',
      ],
    },
    {
      title: 'Results & empty state',
      hint: 'Result counts, filter controls and the empty search state.',
      keys: [
        'resultsSingular',
        'resultsPlural',
        'emptyTitle',
        'emptyBody',
        'clearFiltersLabel',
        'browseCategoriesLabel',
      ],
    },
  ],
  groupTitles: { categoriesPage: 'Categories page' },
  meta: {
    'categoriesPage.eyebrow': { label: 'Eyebrow label' },
    'categoriesPage.title': { label: 'Page title' },
    'categoriesPage.intro': { kind: 'textarea', rows: 3, label: 'Intro text' },
    'categoriesPage.emptyText': { label: 'Empty state text' },
    'categoriesPage.productSingular': { label: 'Product count (singular)' },
    'categoriesPage.productPlural': { label: 'Product count (plural)' },
    'categoriesPage.browseLabel': { label: 'Browse category link label' },
  },
});

const PRODUCT_SCHEMA = buildSchemaFromDefaults(DEFAULT_PRODUCT_CONTENT as unknown as Record<string, unknown>, {
  rootGroups: [
    {
      title: 'Product actions',
      keys: [
        'breadcrumbShopLabel',
        'imageFallbackText',
        'quantityLabel',
        'addToCartLabel',
        'buyNowLabel',
        'outOfStockLabel',
        'whatsappEnquiryLabel',
        'secureNote',
        'deliveryNote',
      ],
    },
    {
      title: 'Section headings',
      keys: [
        'overviewTitle',
        'overviewEmpty',
        'useCasesTitle',
        'featuresTitle',
        'specsTitle',
        'compatibilityTitle',
        'boxTitle',
      ],
    },
    {
      title: 'Reviews',
      keys: [
        'reviewsTitle',
        'reviewsEmpty',
        'writeReviewTitle',
        'noReviewsYet',
        'signInPrompt',
        'submitReviewLabel',
      ],
    },
    {
      title: 'Warranty, delivery & payment',
      keys: [
        'warrantyTitle',
        'warrantyDefault',
        'warrantyLinkLabel',
        'deliveryTitle',
        'deliveryDefault',
        'deliveryLinkLabel',
        'paymentTitle',
        'paymentPoints',
      ],
    },
    {
      title: 'Related products',
      keys: ['relatedEyebrow', 'relatedTitle', 'relatedLinkLabel'],
    },
  ],
  meta: {
    overviewEmpty: { kind: 'textarea', rows: 3 },
    reviewsEmpty: { kind: 'textarea', rows: 3 },
    signInPrompt: { kind: 'textarea', rows: 2 },
    warrantyDefault: { kind: 'textarea', rows: 3 },
    deliveryDefault: { kind: 'textarea', rows: 3 },
    secureNote: { kind: 'text' },
    deliveryNote: { kind: 'text' },
    paymentPoints: { kind: 'string-list', label: 'Payment bullet points' },
  },
});

const CART_SCHEMA = buildSchemaFromDefaults(DEFAULT_CART_CONTENT as unknown as Record<string, unknown>, {
  rootGroupTitle: 'Cart page copy',
  meta: {
    emptyBody: { kind: 'textarea', rows: 3 },
    notice: { kind: 'textarea', rows: 2 },
  },
});

const CHECKOUT_SCHEMA = buildSchemaFromDefaults(DEFAULT_CHECKOUT_CONTENT as unknown as Record<string, unknown>, {
  rootGroups: [
    {
      title: 'Checkout header & steps',
      keys: [
        'title',
        'accountNote',
        'guestNote',
        'deliveryStepLabel',
        'paymentStepLabel',
        'emptyTitle',
        'emptyBody',
        'emptyCta',
      ],
    },
    {
      title: 'Delivery & order summary',
      keys: [
        'contactTitle',
        'contactBody',
        'summaryTitle',
        'totalNote',
        'pickupLabel',
      ],
    },
    {
      title: 'Payment methods',
      keys: [
        'paymentTitle',
        'paymentBody',
        'noPaymentsTitle',
        'noPaymentsBody',
        'bankTransferDetailsTitle',
        'bankTransferNote',
        'bankTransferPendingNote',
        'gatewayPendingNote',
      ],
    },
    {
      title: 'Pay on delivery',
      keys: [
        'payOnDeliveryNote',
        'payOnDeliveryFormTitle',
        'payOnDeliveryFormBody',
        'payOnDeliveryAmountLabel',
        'payOnDeliverySubmitLabel',
        'payOnDeliveryFormNote',
      ],
    },
  ],
  meta: {
    accountNote: { kind: 'text' },
    guestNote: { kind: 'text' },
    emptyBody: { kind: 'text' },
    contactBody: { kind: 'textarea', rows: 2 },
    totalNote: { kind: 'textarea', rows: 2 },
    paymentBody: { kind: 'textarea', rows: 2 },
    bankTransferNote: { kind: 'textarea', rows: 2 },
    bankTransferPendingNote: { kind: 'textarea', rows: 2 },
    gatewayPendingNote: { kind: 'textarea', rows: 2 },
    payOnDeliveryNote: { kind: 'textarea', rows: 3 },
    payOnDeliveryFormBody: { kind: 'textarea', rows: 3 },
    payOnDeliveryFormNote: { kind: 'textarea', rows: 2 },
  },
});

const ORDER_SCHEMA = buildSchemaFromDefaults(DEFAULT_ORDER_CONTENT as unknown as Record<string, unknown>, {
  rootGroups: [
    {
      title: 'Order lookup',
      hint: 'Copy on the /order-lookup tracking form.',
      keys: [
        'lookupTitle',
        'lookupIntro',
        'lookupOrderLabel',
        'lookupOrderPlaceholder',
        'lookupEmailLabel',
        'lookupEmailPlaceholder',
        'lookupButton',
        'lookupLoading',
        'lookupPrivacyNote',
        'lookupNotFoundError',
        'lookupAccountPrompt',
        'lookupAccountLinkLabel',
      ],
    },
    {
      title: 'Payment verification & access',
      keys: [
        'verifyButton',
        'verifyChecking',
        'verifyConfirmedMessage',
        'verifyPendingMessage',
        'accessTitle',
        'accessBody',
        'accessTrackLabel',
        'accessContactLabel',
      ],
    },
    {
      title: 'Bank transfer form',
      keys: [
        'bankFormTitle',
        'bankPayerLabel',
        'bankPayerPlaceholder',
        'bankRefLabel',
        'bankRefPlaceholder',
        'bankProofLabel',
        'bankProofPlaceholder',
        'bankProofNote',
        'bankNoteLabel',
        'bankNotePlaceholder',
        'bankSubmitLabel',
        'bankReceivedTitle',
        'bankReceivedBody',
        'bankTransferDetailsTitle',
        'bankTransferFallbackBody',
      ],
    },
    {
      title: 'Order confirmation headings',
      keys: [
        'paidTitle',
        'paidBody',
        'failedTitle',
        'failedBody',
        'bankTransferReceivedTitle',
        'bankTransferReceivedBody',
        'gatewayPendingTitle',
        'gatewayPendingBody',
        'payOnDeliveryTitle',
        'payOnDeliveryBody',
        'payOnDeliveryWhatsappLabel',
        'payOnDeliveryAmountLabel',
        'paymentVerificationTitle',
        'paymentVerificationBody',
      ],
    },
    {
      title: 'Order page sections',
      keys: [
        'progressTitle',
        'progressEmpty',
        'deliveryTitle',
        'summaryTitle',
        'helpTitle',
        'helpBody',
        'helpWhatsappLabel',
        'helpTrackLabel',
      ],
    },
  ],
  meta: {
    lookupIntro: { kind: 'textarea', rows: 3 },
    lookupPrivacyNote: { kind: 'textarea', rows: 2 },
    accessBody: { kind: 'textarea', rows: 3 },
    paidBody: { kind: 'textarea', rows: 2 },
    failedBody: { kind: 'textarea', rows: 2 },
    bankTransferReceivedBody: { kind: 'textarea', rows: 2 },
    gatewayPendingBody: { kind: 'textarea', rows: 2 },
    payOnDeliveryBody: { kind: 'textarea', rows: 3 },
    paymentVerificationBody: { kind: 'textarea', rows: 2 },
    bankFormTitle: { kind: 'textarea', rows: 2 },
    bankProofNote: { kind: 'textarea', rows: 2 },
    bankTransferFallbackBody: { kind: 'textarea', rows: 2 },
    bankReceivedTitle: { kind: 'text' },
    bankReceivedBody: { kind: 'textarea', rows: 2 },
    lookupNotFoundError: { kind: 'text' },
    verifyPendingMessage: { kind: 'textarea', rows: 2 },
    helpBody: { kind: 'textarea', rows: 2 },
  },
});

const ABOUT_SCHEMA = buildSchemaFromDefaults(DEFAULT_ABOUT_CONTENT as unknown as Record<string, unknown>, {
  rootGroups: [
    {
      title: 'Hero',
      keys: ['eyebrow', 'title', 'intro', 'image_url', 'image_alt'],
    },
    {
      title: 'Values heading',
      keys: ['valuesEyebrow', 'valuesTitle'],
    },
    {
      title: 'Call to action',
      keys: ['ctaTitle', 'ctaBody', 'cta_text', 'cta_link', 'secondaryCtaText', 'secondaryCtaLink'],
    },
  ],
  groupTitles: { values: 'Values list' },
  meta: {
    intro: { kind: 'textarea', rows: 5 },
    image_url: { kind: 'image', label: 'Hero image URL' },
    image_alt: { label: 'Hero image alt text' },
    ctaBody: { kind: 'textarea', rows: 2 },
    cta_link: { kind: 'url' },
    secondaryCtaLink: { kind: 'url' },
    values: {
      itemLabel: 'Value',
      addItem: { title: 'New value', body: '' },
      subLabels: { title: 'Title', body: 'Body text' },
      subKinds: { body: 'textarea' },
    },
  },
});

const FAQ_SCHEMA = buildSchemaFromDefaults(DEFAULT_FAQ_CONTENT as unknown as Record<string, unknown>, {
  rootGroupTitle: 'Header & help card',
  groupTitles: { items: 'Questions' },
  meta: {
    emptyText: { kind: 'text' },
    helpBody: { kind: 'textarea', rows: 3 },
    items: {
      itemLabel: 'Question',
      addItem: { q: 'New question', a: 'Answer text.' },
      subLabels: { q: 'Question', a: 'Answer' },
      subKinds: { q: 'text', a: 'textarea' },
    },
  },
});

const CONTACT_SCHEMA = buildSchemaFromDefaults(DEFAULT_CONTACT_CONTENT as unknown as Record<string, unknown>, {
  rootGroups: [
    {
      title: 'Header & contact cards',
      keys: [
        'eyebrow',
        'title',
        'intro',
        'phoneCardLabel',
        'whatsappCardLabel',
        'emailCardLabel',
        'addressCardLabel',
      ],
    },
    {
      title: 'Form & success message',
      keys: [
        'formTitle',
        'messageLabel',
        'messagePlaceholder',
        'submitLabel',
        'successTitle',
        'successBody',
        'successLinkLabel',
      ],
    },
  ],
  meta: {
    intro: { kind: 'textarea', rows: 3 },
    whatsappCardLabel: { label: 'WhatsApp card sub-label' },
    messagePlaceholder: { kind: 'textarea', rows: 2, label: 'Message placeholder' },
    successBody: { kind: 'textarea', rows: 2 },
  },
});

const POLICIES_SCHEMA = buildSchemaFromDefaults(DEFAULT_POLICIES_CONTENT as unknown as Record<string, unknown>, {
  rootGroupTitle: 'Policies sidebar',
  groupTitles: {
    shipping: 'Shipping & Delivery policy',
    returns: 'Returns & Refunds policy',
    warranty: 'Warranty policy',
    privacy: 'Privacy policy',
    terms: 'Terms & conditions',
  },
  meta: {
    sidebarTitle: { label: 'Sidebar heading' },
    'support.textBefore': { label: 'Support text before link' },
    'support.linkLabel': { label: 'Support link label' },
    'support.linkHref': { kind: 'url', label: 'Support link URL' },
    'support.textAfter': { label: 'Support text after link' },
    'shipping.updated': { label: 'Last updated text' },
    'returns.updated': { label: 'Last updated text' },
    'warranty.updated': { label: 'Last updated text' },
    'privacy.updated': { label: 'Last updated text' },
    'terms.updated': { label: 'Last updated text' },
    'shipping.sections': {
      itemLabel: 'Section',
      addItem: { heading: 'New section', body: '' },
      subLabels: { heading: 'Heading', body: 'Body text' },
      subKinds: { body: 'textarea' },
    },
    'returns.sections': {
      itemLabel: 'Section',
      addItem: { heading: 'New section', body: '' },
      subLabels: { heading: 'Heading', body: 'Body text' },
      subKinds: { body: 'textarea' },
    },
    'warranty.sections': {
      itemLabel: 'Section',
      addItem: { heading: 'New section', body: '' },
      subLabels: { heading: 'Heading', body: 'Body text' },
      subKinds: { body: 'textarea' },
    },
    'privacy.sections': {
      itemLabel: 'Section',
      addItem: { heading: 'New section', body: '' },
      subLabels: { heading: 'Heading', body: 'Body text' },
      subKinds: { body: 'textarea' },
    },
    'terms.sections': {
      itemLabel: 'Section',
      addItem: { heading: 'New section', body: '' },
      subLabels: { heading: 'Heading', body: 'Body text' },
      subKinds: { body: 'textarea' },
    },
  },
});

const NAVIGATION_SCHEMA = buildSchemaFromDefaults(DEFAULT_NAVIGATION_CONTENT as unknown as Record<string, unknown>, {
  groupTitles: {
    links: 'Mobile & quick menu links',
    primaryLinks: 'Desktop primary navigation',
    ui: 'Header & menu labels',
  },
  meta: {
    links: {
      itemLabel: 'Menu link',
      addItem: { label: 'New link', href: '/products' },
    },
    primaryLinks: {
      itemLabel: 'Primary link',
      addItem: { label: 'New link', href: '/products' },
    },
  },
});

const FOOTER_SCHEMA = buildSchemaFromDefaults(DEFAULT_FOOTER_CONTENT as unknown as Record<string, unknown>, {
  rootGroups: [
    {
      title: 'Brand & column titles',
      keys: ['description', 'shopTitle', 'shopAllLabel', 'companyTitle', 'helpTitle', 'rightsText'],
    },
  ],
  groupTitles: { companyLinks: 'Company links', helpLinks: 'Help & policy links', payments: 'Payment badges' },
  meta: {
    description: { kind: 'textarea', rows: 3 },
    rightsText: { label: 'Copyright suffix' },
    companyLinks: {
      itemLabel: 'Company link',
      addItem: { label: 'New link', href: '/about' },
    },
    helpLinks: {
      itemLabel: 'Help link',
      addItem: { label: 'New policy', href: '/policies/shipping' },
    },
    payments: { kind: 'string-list', label: 'Payment badges' },
  },
});

const SETTINGS_SCHEMA: SitePageSchema = {
  groups: [
    {
      title: 'Brand & identity',
      hint: 'Store name, tagline and logo/icon URLs.',
      fields: [
        { path: 'site_name', label: 'Store name', kind: 'text' },
        { path: 'tagline', label: 'Tagline', kind: 'text' },
        { path: 'logo_url', label: 'Logo URL', kind: 'image' },
        { path: 'logo_inverted_url', label: 'Inverted logo URL', kind: 'image' },
        { path: 'favicon_url', label: 'Favicon URL', kind: 'image' },
      ],
    },
    {
      title: 'Contact & support',
      fields: [
        { path: 'contact_email', label: 'Contact email', kind: 'text', placeholder: 'hello@example.com' },
        { path: 'contact_phone', label: 'Contact phone', kind: 'text', placeholder: '070...' },
        { path: 'whatsapp_number', label: 'WhatsApp number', kind: 'text', placeholder: '070...' },
        {
          path: 'whatsapp_enquiry_template',
          label: 'WhatsApp enquiry message template',
          kind: 'textarea',
          rows: 3,
          hint: 'Use {product} where the product name should be inserted.',
        },
        { path: 'business_address', label: 'Business address', kind: 'textarea', rows: 2 },
        { path: 'business_hours', label: 'Business hours', kind: 'text' },
      ],
    },
    {
      title: 'Announcement bar',
      hint: 'The scrolling bar at the very top of the storefront.',
      fields: [
        { path: 'announcement_bar_active', label: 'Show announcement bar', kind: 'boolean' },
        { path: 'announcement_bar_text', label: 'Announcement text', kind: 'text' },
        { path: 'announcement_bar_link', label: 'Announcement link', kind: 'url' },
        { path: 'announcement_bar_color', label: 'Announcement bar colour', kind: 'color' },
      ],
    },
    {
      title: 'Social links',
      fields: [
        { path: 'social_instagram', label: 'Instagram URL', kind: 'url' },
        { path: 'social_facebook', label: 'Facebook URL', kind: 'url' },
        { path: 'social_twitter', label: 'X / Twitter URL', kind: 'url' },
        { path: 'social_tiktok', label: 'TikTok URL', kind: 'url' },
        { path: 'social_youtube', label: 'YouTube URL', kind: 'url' },
      ],
    },
    {
      title: 'Currency & tax',
      fields: [
        { path: 'currency_code', label: 'Currency code', kind: 'text' },
        { path: 'currency_symbol', label: 'Currency symbol', kind: 'text' },
        { path: 'tax_rate', label: 'Tax rate (%)', kind: 'number' },
        { path: 'tax_inclusive', label: 'Prices include tax', kind: 'boolean' },
      ],
    },
    {
      title: 'Payment methods',
      hint: 'Toggle which payment options customers can choose at checkout.',
      fields: [
        { path: 'paystack_enabled', label: 'Enable Card / Debit Card (Paystack)', kind: 'boolean' },
        { path: 'flutterwave_enabled', label: 'Enable Flutterwave', kind: 'boolean' },
        { path: 'bank_transfer_enabled', label: 'Enable bank transfer', kind: 'boolean' },
        { path: 'pay_on_delivery_enabled', label: 'Enable pay on delivery', kind: 'boolean' },
        { path: 'pay_on_delivery_note', label: 'Pay on delivery note', kind: 'textarea', rows: 2 },
      ],
    },
    {
      title: 'Bank transfer details',
      fields: [
        { path: 'bank_name', label: 'Bank name', kind: 'text' },
        { path: 'bank_account_name', label: 'Account name', kind: 'text' },
        { path: 'bank_account_number', label: 'Account number', kind: 'text' },
        {
          path: 'bank_transfer_instructions',
          label: 'Transfer instructions',
          kind: 'textarea',
          rows: 3,
        },
      ],
    },
  ],
};

/* -------------------------------------------------------------------------- */
/* Page registry                                                              */
/* -------------------------------------------------------------------------- */

function contentNormalizer<T>(defaults: T) {
  return (raw: unknown) => mergePageContent<T>(defaults, raw);
}

function normalizeSettings(raw: unknown): SiteSettings {
  if (!isPlainObject(raw)) return DEFAULT_SITE_SETTINGS;
  return { ...DEFAULT_SITE_SETTINGS, ...(raw as Partial<SiteSettings>) } as SiteSettings;
}

export const SITE_PAGES: SitePageDef[] = [
  {
    id: 'home',
    label: 'Home',
    description: 'Homepage sections, layout and featured collections.',
    group: 'Main pages',
    icon: 'home',
    contentSlug: 'home',
    saveTitle: 'Homepage',
    draftKey: 'bg_draft_v1_storefront_home',
    livePath: '/',
    schema: { groups: [] },
    normalize: (raw) => raw,
  },
  {
    id: 'shop',
    label: 'Shop',
    description: 'Product listing, filters, search and categories index.',
    group: 'Main pages',
    icon: 'shop',
    contentSlug: 'shop',
    saveTitle: 'Shop',
    draftKey: 'bg_draft_v1_storefront_shop',
    livePath: '/products',
    schema: SHOP_SCHEMA,
    normalize: contentNormalizer<ShopContent>(DEFAULT_SHOP_CONTENT),
  },
  {
    id: 'product',
    label: 'Product page',
    description: 'Product detail template: actions, sections, reviews and trust copy.',
    group: 'Storefront pages',
    icon: 'tag',
    contentSlug: 'product',
    saveTitle: 'Product Page',
    draftKey: 'bg_draft_v1_storefront_product',
    livePath: '/products/:slug',
    schema: PRODUCT_SCHEMA,
    normalize: contentNormalizer<ProductContent>(DEFAULT_PRODUCT_CONTENT),
  },
  {
    id: 'cart',
    label: 'Cart',
    description: 'Shopping cart headings, empty state and summary notice.',
    group: 'Storefront pages',
    icon: 'cart',
    contentSlug: 'cart',
    saveTitle: 'Cart Page',
    draftKey: 'bg_draft_v1_storefront_cart',
    livePath: '/cart',
    schema: CART_SCHEMA,
    normalize: contentNormalizer<CartContent>(DEFAULT_CART_CONTENT),
  },
  {
    id: 'checkout',
    label: 'Checkout',
    description: 'Checkout steps, delivery, payment method and pay-on-delivery copy.',
    group: 'Storefront pages',
    icon: 'card',
    contentSlug: 'checkout',
    saveTitle: 'Checkout',
    draftKey: 'bg_draft_v1_storefront_checkout',
    livePath: '/checkout',
    schema: CHECKOUT_SCHEMA,
    normalize: contentNormalizer<CheckoutContent>(DEFAULT_CHECKOUT_CONTENT),
  },
  {
    id: 'order',
    label: 'Order tracking & confirmation',
    description: 'Order lookup, bank transfer form and order status messages.',
    group: 'Storefront pages',
    icon: 'truck',
    contentSlug: 'order',
    saveTitle: 'Order Tracking & Confirmation',
    draftKey: 'bg_draft_v1_storefront_order',
    livePath: '/order-lookup',
    schema: ORDER_SCHEMA,
    normalize: contentNormalizer<OrderContent>(DEFAULT_ORDER_CONTENT),
  },
  {
    id: 'about',
    label: 'About',
    description: 'About page story, values and call to action.',
    group: 'Storefront pages',
    icon: 'info',
    contentSlug: 'about',
    saveTitle: 'About Page',
    draftKey: 'bg_draft_v1_storefront_about',
    livePath: '/about',
    schema: ABOUT_SCHEMA,
    normalize: contentNormalizer<AboutContent>(DEFAULT_ABOUT_CONTENT),
  },
  {
    id: 'faq',
    label: 'FAQ',
    description: 'Frequently asked questions and help card.',
    group: 'Storefront pages',
    icon: 'help',
    contentSlug: 'faq',
    saveTitle: 'FAQ Page',
    draftKey: 'bg_draft_v1_storefront_faq',
    livePath: '/faq',
    schema: FAQ_SCHEMA,
    normalize: contentNormalizer<FaqContent>(DEFAULT_FAQ_CONTENT),
  },
  {
    id: 'contact',
    label: 'Contact',
    description: 'Contact cards, enquiry form and success message.',
    group: 'Storefront pages',
    icon: 'mail',
    contentSlug: 'contact',
    saveTitle: 'Contact Page',
    draftKey: 'bg_draft_v1_storefront_contact',
    livePath: '/contact',
    schema: CONTACT_SCHEMA,
    normalize: contentNormalizer<ContactContent>(DEFAULT_CONTACT_CONTENT),
  },
  {
    id: 'policies',
    label: 'Policies',
    description: 'Shipping, returns, warranty, privacy and terms content.',
    group: 'Storefront pages',
    icon: 'shield',
    contentSlug: 'policies',
    saveTitle: 'Policies',
    draftKey: 'bg_draft_v1_storefront_policies',
    livePath: '/policies/shipping',
    schema: POLICIES_SCHEMA,
    normalize: contentNormalizer<PoliciesContent>(DEFAULT_POLICIES_CONTENT),
  },
  {
    id: 'navigation',
    label: 'Header & navigation',
    description: 'Storefront header links and menu labels.',
    group: 'Global sections',
    icon: 'menu',
    contentSlug: 'navigation',
    saveTitle: 'Navigation',
    draftKey: 'bg_draft_v1_storefront_navigation',
    livePath: '/',
    schema: NAVIGATION_SCHEMA,
    normalize: contentNormalizer<NavigationContent>(DEFAULT_NAVIGATION_CONTENT),
  },
  {
    id: 'footer',
    label: 'Footer',
    description: 'Footer brand copy, link columns and payment badges.',
    group: 'Global sections',
    icon: 'footer',
    contentSlug: 'footer',
    saveTitle: 'Footer',
    draftKey: 'bg_draft_v1_storefront_footer',
    livePath: '/',
    schema: FOOTER_SCHEMA,
    normalize: contentNormalizer<FooterContent>(DEFAULT_FOOTER_CONTENT),
  },
  {
    id: 'settings',
    label: 'Site settings',
    description: 'Brand identity, contact details, announcement bar, socials, currency and payments.',
    group: 'Settings',
    icon: 'settings',
    contentSlug: null,
    saveTitle: null,
    draftKey: 'bg_draft_v1_admin_settings',
    livePath: '/',
    schema: SETTINGS_SCHEMA,
    normalize: normalizeSettings,
  },
];

export const SITE_PAGE_GROUPS: SitePageGroup[] = [
  'Main pages',
  'Storefront pages',
  'Global sections',
  'Settings',
];

export function getSitePage(id: SitePageId): SitePageDef {
  return SITE_PAGES.find((page) => page.id === id) ?? SITE_PAGES[0];
}

export function isSitePageId(value: string): value is SitePageId {
  return SITE_PAGES.some((page) => page.id === value);
}

/* -------------------------------------------------------------------------- */
/* Schema helpers                                                             */
/* -------------------------------------------------------------------------- */

export function describeSiteField(
  schema: SitePageSchema,
  path: string
): { group: string; label: string } | null {
  for (const group of schema.groups) {
    for (const field of group.fields) {
      if (field.path === path) return { group: group.title, label: field.label };
      if (path.startsWith(`${field.path}.`)) {
        const rest = path.slice(field.path.length + 1).split('.');
        if (/^\d+$/.test(rest[0])) {
          const index = Number(rest[0]) + 1;
          const subKey = rest[1];
          const subField = subKey ? field.fields?.find((sub) => sub.path === subKey) : null;
          const itemNoun = field.itemLabel ?? field.label.replace(/s$/, '');
          const subLabel = subField ? ` · ${subField.label}` : '';
          return {
            group: group.title,
            label: `${itemNoun} ${index}${subLabel}`,
          };
        }
        const subField = field.fields?.find((sub) => sub.path === rest.join('.'));
        if (subField) {
          return { group: group.title, label: `${field.label} · ${subField.label}` };
        }
      }
    }
  }
  return null;
}

/** Paths that should be highlighted on the canvas for a selected field. */
export function fieldPathIsActive(elementPath: string | null, selectedField: string | null): boolean {
  if (!elementPath || !selectedField) return false;
  return (
    elementPath === selectedField ||
    selectedField.startsWith(`${elementPath}.`) ||
    elementPath.startsWith(`${selectedField}.`)
  );
}

/** Default values dictionary keyed by page id for the builder page. */
export const SITE_PAGE_DEFAULTS: Record<SitePageId, unknown> = {
  home: null,
  shop: DEFAULT_SHOP_CONTENT,
  product: DEFAULT_PRODUCT_CONTENT,
  cart: DEFAULT_CART_CONTENT,
  checkout: DEFAULT_CHECKOUT_CONTENT,
  order: DEFAULT_ORDER_CONTENT,
  about: DEFAULT_ABOUT_CONTENT,
  faq: DEFAULT_FAQ_CONTENT,
  contact: DEFAULT_CONTACT_CONTENT,
  policies: DEFAULT_POLICIES_CONTENT,
  navigation: DEFAULT_NAVIGATION_CONTENT,
  footer: DEFAULT_FOOTER_CONTENT,
  settings: DEFAULT_SITE_SETTINGS,
};
