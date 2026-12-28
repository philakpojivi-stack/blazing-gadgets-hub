export interface TrustBadge {
  icon: 'truck' | 'shield' | 'refresh' | 'award' | 'globe';
  label: string;
}

export interface SolutionItem {
  title: string;
  audience: string;
  description: string;
  linkLabel: string;
  href: string;
}

export interface WhyShopItem {
  title: string;
  body: string;
}

export interface PanelItem {
  title: string;
  sub: string;
}

export interface HeroFallbackContent {
  eyebrow: string;
  title: string;
  titleHighlight: string;
  description: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel: string;
  secondaryHref: string;
  /** Button label on automatic hero slides built from featured products. */
  productCtaLabel: string;
  highlights: string[];
  panelEyebrow: string;
  panelTitle: string;
  panelNote: string;
  panelItems: PanelItem[];
}

/** Per-product text overrides for the automatic featured-product hero slides. */
export interface HeroProductOverride {
  hook?: string;
  eyebrow?: string;
  subheading?: string;
}

export type HomepageSectionId =
  | 'hero'
  | 'trustBadges'
  | 'featured'
  | 'categories'
  | 'promo'
  | 'solutions'
  | 'newArrivals'
  | 'deals'
  | 'bestSellers'
  | 'whyShop'
  | 'testimonials'
  | 'social'
  | 'newsletter'
  | 'support';

export type HomepageSectionSpacing = 'compact' | 'normal' | 'roomy';

export interface HomepageSectionSetting {
  id: HomepageSectionId;
  visible: boolean;
  spacing: HomepageSectionSpacing;
}

export interface HomepageLayout {
  sections: HomepageSectionSetting[];
}

export const DEFAULT_HOMEPAGE_SECTION_ORDER: HomepageSectionId[] = [
  'hero',
  'trustBadges',
  'featured',
  'categories',
  'promo',
  'solutions',
  'newArrivals',
  'deals',
  'bestSellers',
  'whyShop',
  'testimonials',
  'social',
  'newsletter',
  'support',
];

export const HOMEPAGE_SECTION_META: Record<
  HomepageSectionId,
  { label: string; description: string }
> = {
  hero: { label: 'Hero Banner', description: 'Top hero slider / default banner' },
  trustBadges: { label: 'Trust Strip', description: 'Icon + text highlights' },
  featured: { label: 'Featured Products', description: 'Hand-picked featured grid' },
  categories: { label: 'Shop by Category', description: 'Category tiles and links' },
  promo: { label: 'Promo Banner', description: 'Seasonal offer strip' },
  solutions: { label: 'Shop by Need', description: 'Audience-based solution cards' },
  newArrivals: { label: 'New Arrivals', description: 'Newest products rail' },
  deals: { label: 'Deals & Price Drops', description: 'Active sale products' },
  bestSellers: { label: 'Best Sellers', description: 'Most-ordered products rail' },
  whyShop: { label: 'Why Shop With Us', description: 'Reasons + support call to action' },
  testimonials: { label: 'Testimonials', description: 'Customer quotes' },
  social: { label: 'Social Gallery', description: 'Social / lifestyle image grid' },
  newsletter: { label: 'Newsletter', description: 'Email capture block' },
  support: { label: 'Support Strip', description: 'Bottom dark call-to-action strip' },
};

export interface HomepageContent {
  layout: HomepageLayout;
  hero: HeroFallbackContent;
  heroProductOverrides: Record<string, HeroProductOverride>;
  trustBadges: TrustBadge[];
  shopLinkLabel: string;
  categories: {
    eyebrow: string;
    title: string;
    subtitle: string;
    linkLabel: string;
    emptyText: string;
  };
  featured: {
    eyebrow: string;
    title: string;
    subtitle: string;
    linkLabel: string;
    emptyTitle: string;
    emptyText: string;
    emptyCtaLabel: string;
    emptyWhatsappLabel: string;
  };
  newArrivals: {
    eyebrow: string;
    title: string;
    subtitle: string;
    linkLabel: string;
    emptyText: string;
  };
  bestSellers: {
    eyebrow: string;
    title: string;
    linkLabel: string;
    emptyText: string;
  };
  deals: {
    eyebrow: string;
    title: string;
    description: string;
    linkLabel: string;
    emptyText: string;
  };
  promo: {
    eyebrow: string;
  };
  solutions: {
    eyebrow: string;
    title: string;
    intro: string;
    items: SolutionItem[];
  };
  whyShop: {
    eyebrow: string;
    title: string;
    intro: string;
    primaryLabel: string;
    primaryHref: string;
    whatsappLabel: string;
    items: WhyShopItem[];
  };
  testimonials: {
    eyebrow: string;
    title: string;
  };
  social: {
    eyebrow: string;
    title: string;
  };
  newsletter: {
    eyebrow: string;
    title: string;
    body: string;
    placeholder: string;
    buttonText: string;
    successText: string;
    consentLabel: string;
    mockupEyebrow: string;
    mockupTitle: string;
    mockupNote: string;
  };
  support: {
    eyebrow: string;
    title: string;
    body: string;
    primaryLabel: string;
    primaryHref: string;
    whatsappLabel: string;
  };
}

export interface NavLinkItem {
  label: string;
  href: string;
}

export interface FooterContent {
  description: string;
  shopTitle: string;
  shopAllLabel: string;
  companyTitle: string;
  companyLinks: NavLinkItem[];
  helpTitle: string;
  helpLinks: NavLinkItem[];
  payments: string[];
  rightsText: string;
}

export interface NavigationContent {
  links: NavLinkItem[];
  primaryLinks: NavLinkItem[];
  ui: {
    viewAllCategories: string;
    shopByCategory: string;
    signIn: string;
    myAccount: string;
    wishlist: string;
    admin: string;
    allCategories: string;
    searchPlaceholder: string;
    searchButton: string;
    savedLabel: string;
    accountCaption: string;
    cartCaption: string;
    cartLabel: string;
    trackOrder: string;
    browseCategoriesTitle: string;
    browseCategoriesSubtitle: string;
    categoriesEmptyText: string;
    subcategoryEmptyText: string;
    viewAllPrefix: string;
    mobileMenuIntro: string;
    mobileHelpTitle: string;
    mobileHelpBody: string;
    whatsappLabel: string;
    contactLabel: string;
  };
}

export interface AboutValue {
  title: string;
  body: string;
}

export interface AboutContent {
  eyebrow: string;
  title: string;
  intro: string;
  image_url: string;
  image_alt: string;
  valuesEyebrow: string;
  valuesTitle: string;
  values: AboutValue[];
  ctaTitle: string;
  ctaBody: string;
  cta_text: string;
  cta_link: string;
  secondaryCtaText: string;
  secondaryCtaLink: string;
}

export interface FaqItem {
  q: string;
  a: string;
}

export interface FaqContent {
  eyebrow: string;
  title: string;
  emptyText: string;
  helpTitle: string;
  helpBody: string;
  whatsappLabel: string;
  contactLabel: string;
  items: FaqItem[];
}

export interface ContactContent {
  eyebrow: string;
  title: string;
  intro: string;
  phoneCardLabel: string;
  whatsappCardLabel: string;
  emailCardLabel: string;
  addressCardLabel: string;
  formTitle: string;
  messageLabel: string;
  messagePlaceholder: string;
  submitLabel: string;
  successTitle: string;
  successBody: string;
  successLinkLabel: string;
}

export interface PolicySection {
  heading: string;
  body: string;
}

export interface PolicyDetail {
  title: string;
  updated: string;
  sections: PolicySection[];
}

export type PolicySlug = 'shipping' | 'returns' | 'warranty' | 'privacy' | 'terms';

export interface PoliciesContent {
  sidebarTitle: string;
  lastUpdatedLabel: string;
  support: {
    textBefore: string;
    linkLabel: string;
    linkHref: string;
    textAfter: string;
  };
  shipping: PolicyDetail;
  returns: PolicyDetail;
  warranty: PolicyDetail;
  privacy: PolicyDetail;
  terms: PolicyDetail;
}

export interface ShopContent {
  allProductsTitle: string;
  allProductsBreadcrumb: string;
  shopBreadcrumb: string;
  dealsTitle: string;
  dealsBreadcrumb: string;
  searchTitlePrefix: string;
  searchBreadcrumbPrefix: string;
  emptyTitle: string;
  emptyBody: string;
  clearFiltersLabel: string;
  browseCategoriesLabel: string;
  resultsSingular: string;
  resultsPlural: string;
  categoriesPage: {
    eyebrow: string;
    title: string;
    intro: string;
    emptyText: string;
    productSingular: string;
    productPlural: string;
    browseLabel: string;
  };
}

export interface ProductContent {
  breadcrumbShopLabel: string;
  imageFallbackText: string;
  quantityLabel: string;
  addToCartLabel: string;
  buyNowLabel: string;
  outOfStockLabel: string;
  whatsappEnquiryLabel: string;
  secureNote: string;
  deliveryNote: string;
  overviewTitle: string;
  overviewEmpty: string;
  useCasesTitle: string;
  featuresTitle: string;
  specsTitle: string;
  compatibilityTitle: string;
  boxTitle: string;
  reviewsTitle: string;
  reviewsEmpty: string;
  writeReviewTitle: string;
  noReviewsYet: string;
  signInPrompt: string;
  submitReviewLabel: string;
  warrantyTitle: string;
  warrantyDefault: string;
  warrantyLinkLabel: string;
  deliveryTitle: string;
  deliveryDefault: string;
  deliveryLinkLabel: string;
  paymentTitle: string;
  paymentPoints: string[];
  relatedEyebrow: string;
  relatedTitle: string;
  relatedLinkLabel: string;
}

export interface CartContent {
  title: string;
  emptyTitle: string;
  emptyBody: string;
  emptyCta: string;
  continueLabel: string;
  summaryTitle: string;
  couponPlaceholder: string;
  notice: string;
}

export interface CheckoutContent {
  emptyTitle: string;
  emptyBody: string;
  emptyCta: string;
  title: string;
  accountNote: string;
  guestNote: string;
  deliveryStepLabel: string;
  paymentStepLabel: string;
  contactTitle: string;
  contactBody: string;
  paymentTitle: string;
  paymentBody: string;
  noPaymentsTitle: string;
  noPaymentsBody: string;
  bankTransferDetailsTitle: string;
  bankTransferNote: string;
  bankTransferPendingNote: string;
  gatewayPendingNote: string;
  payOnDeliveryNote: string;
  payOnDeliveryFormTitle: string;
  payOnDeliveryFormBody: string;
  payOnDeliveryAmountLabel: string;
  payOnDeliverySubmitLabel: string;
  payOnDeliveryFormNote: string;
  summaryTitle: string;
  totalNote: string;
  pickupLabel: string;
}

export interface OrderContent {
  lookupTitle: string;
  lookupIntro: string;
  lookupOrderLabel: string;
  lookupOrderPlaceholder: string;
  lookupEmailLabel: string;
  lookupEmailPlaceholder: string;
  lookupButton: string;
  lookupLoading: string;
  lookupPrivacyNote: string;
  lookupNotFoundError: string;
  verifyButton: string;
  verifyChecking: string;
  verifyConfirmedMessage: string;
  verifyPendingMessage: string;
  bankFormTitle: string;
  bankPayerLabel: string;
  bankPayerPlaceholder: string;
  bankRefLabel: string;
  bankRefPlaceholder: string;
  bankProofLabel: string;
  bankProofPlaceholder: string;
  bankProofNote: string;
  bankNoteLabel: string;
  bankNotePlaceholder: string;
  bankSubmitLabel: string;
  bankReceivedTitle: string;
  bankReceivedBody: string;
  lookupAccountPrompt: string;
  lookupAccountLinkLabel: string;
  accessTitle: string;
  accessBody: string;
  accessTrackLabel: string;
  accessContactLabel: string;
  paidTitle: string;
  paidBody: string;
  failedTitle: string;
  failedBody: string;
  bankTransferReceivedTitle: string;
  bankTransferReceivedBody: string;
  gatewayPendingTitle: string;
  gatewayPendingBody: string;
  payOnDeliveryTitle: string;
  payOnDeliveryBody: string;
  payOnDeliveryWhatsappLabel: string;
  payOnDeliveryAmountLabel: string;
  paymentVerificationTitle: string;
  paymentVerificationBody: string;
  bankTransferDetailsTitle: string;
  bankTransferFallbackBody: string;
  progressTitle: string;
  progressEmpty: string;
  deliveryTitle: string;
  summaryTitle: string;
  helpTitle: string;
  helpBody: string;
  helpWhatsappLabel: string;
  helpTrackLabel: string;
}

export function normalizeHomepageLayout(
  layout?: Partial<HomepageLayout> | null
): HomepageSectionSetting[] {
  const stored = Array.isArray(layout?.sections) ? layout.sections : [];
  const seen = new Set<HomepageSectionId>();
  const result: HomepageSectionSetting[] = [];
  for (const raw of stored) {
    const id = raw?.id as HomepageSectionId | undefined;
    if (!id || !(id in HOMEPAGE_SECTION_META) || seen.has(id)) continue;
    seen.add(id);
    result.push({
      id,
      visible: raw.visible !== false,
      spacing:
        raw.spacing === 'compact' || raw.spacing === 'roomy' ? raw.spacing : 'normal',
    });
  }
  for (const id of DEFAULT_HOMEPAGE_SECTION_ORDER) {
    if (!seen.has(id)) result.push({ id, visible: true, spacing: 'normal' });
  }
  return result;
}

function normalizeHeroProductOverrides(value: unknown): Record<string, HeroProductOverride> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const result: Record<string, HeroProductOverride> = {};
  for (const [productId, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!productId || !raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
    const entry: HeroProductOverride = {};
    for (const field of ['hook', 'eyebrow', 'subheading'] as const) {
      const fieldValue = (raw as Record<string, unknown>)[field];
      if (typeof fieldValue === 'string') entry[field] = fieldValue;
    }
    if (Object.keys(entry).length > 0) result[productId] = entry;
  }
  return result;
}

export function normalizeHomepageContent(content: unknown): HomepageContent {
  const merged = mergePageContent<HomepageContent>(DEFAULT_HOMEPAGE_CONTENT, content);
  return {
    ...merged,
    layout: { sections: normalizeHomepageLayout(merged.layout) },
    heroProductOverrides: normalizeHeroProductOverrides(merged.heroProductOverrides),
  };
}

export const DEFAULT_HOMEPAGE_CONTENT: HomepageContent = {
  layout: {
    sections: DEFAULT_HOMEPAGE_SECTION_ORDER.map((id) => ({
      id,
      visible: true,
      spacing: 'normal' as const,
    })),
  },
  hero: {
    eyebrow: 'Smart Tech. Better Life.',
    title: 'Smart tech that pays off',
    titleHighlight: 'every single day',
    description:
      'From lecture halls and side hustles to living rooms — shop laptops, phones, power and audio with clear Naira prices, honest stock counts and delivery to your door anywhere in Nigeria.',
    primaryLabel: 'Shop all gadgets',
    primaryHref: '/products',
    secondaryLabel: 'Browse categories',
    secondaryHref: '#categories',
    productCtaLabel: 'Shop Now',
    highlights: ['Pay on delivery', 'Verified in-stock items', 'Doorstep delivery nationwide'],
    panelEyebrow: 'Shop by need',
    panelTitle: 'Everyday tech essentials',
    panelNote: 'Secure checkout · Card, transfer & pay on delivery',
    panelItems: [
      { title: 'Computing', sub: 'Laptops & computer accessories' },
      { title: 'Phones & Tablets', sub: 'Stay connected' },
      { title: 'Power & Solar', sub: 'Keep devices running' },
      { title: 'Audio & Wearables', sub: 'Sound on the go' },
    ],
  },
  heroProductOverrides: {},
  trustBadges: [
    { icon: 'shield', label: 'Secure Checkout & Verified Payments' },
    { icon: 'award', label: 'Clear Naira Prices — No Hidden Fees' },
    { icon: 'truck', label: 'Nationwide Delivery, Door to Door' },
    { icon: 'globe', label: 'Verified Product Details & Stock' },
    { icon: 'refresh', label: 'Real Human Support on WhatsApp' },
  ],
  shopLinkLabel: 'Explore the whole shop',
  categories: {
    eyebrow: 'Shop by Category',
    title: 'Find What Fits Your Home, Work & Day',
    subtitle:
      'Spread out by what you need — Phones and Tablets, Laptops, Electronics, Appliances, Solar and Power and Storage, Routers and MiFi, each with its own subcategories.',
    linkLabel: 'View All Categories',
    emptyText: 'Categories will appear here once they are added.',
  },
  featured: {
    eyebrow: 'Featured This Week',
    title: 'Gadgets Worth Every Naira',
    subtitle:
      'A rotating preview of our hand-picked favourites - fresh featured picks refresh every 24 hours.',
    linkLabel: 'See All Products',
    emptyTitle: 'Fresh stock is on the way',
    emptyText: 'Featured products will appear here as soon as they are published.',
    emptyCtaLabel: 'Explore the whole shop',
    emptyWhatsappLabel: 'Ask on WhatsApp',
  },
  newArrivals: {
    eyebrow: 'Just Landed',
    title: 'Fresh stock first dibs',
    subtitle:
      'Be first to own the latest drops — new stock lands here before anywhere else.',
    linkLabel: 'Shop New Arrivals',
    emptyText: 'New arrivals will appear here as soon as products are published.',
  },
  bestSellers: {
    eyebrow: 'Customer Favourites',
    title: 'What People Are Ordering Most',
    linkLabel: 'View Best Sellers',
    emptyText: 'Best sellers will appear here once real customer orders start coming in.',
  },
  deals: {
    eyebrow: 'Deals & Price Drops',
    title: 'Deals That Won’t Wait Around',
    description:
      'Price drops on the gadgets you’re already searching for — grab them before they’re gone.',
    linkLabel: 'See Every Deal',
    emptyText: 'There are no active deals right now. Check back soon or browse the full shop.',
  },
  promo: {
    eyebrow: 'Limited Offer',
  },
  solutions: {
    eyebrow: 'Shop by Need',
    title: 'Built for How You Actually Live & Work',
    intro:
      'You don’t need every gadget — you need the right ones. Start with the part of your day you want to make easier.',
    items: [
      {
        title: 'Ace Your Semester',
        audience: 'For Students',
        description:
          'Laptops, tablets and audio that handle lectures, assignments, research and hostel nights — without draining your data or your budget.',
        linkLabel: 'Shop study essentials',
        href: '/products?category=laptops',
      },
      {
        title: 'Work From Anywhere, Stress-Free',
        audience: 'For Remote Workers & Freelancers',
        description:
          'Backup power, fast chargers and connectivity gear that keep your video calls, deadlines and invoices moving — even when the power doesn’t.',
        linkLabel: 'Shop remote-work gear',
        href: '/products?category=accessories-and-connectivity',
      },
      {
        title: 'Keep the lights on stay productive',
        audience: 'For Homes & Small Businesses',
        description:
          'Power banks, chargers, solar and inverters that keep your family comfortable and your shop open through every outage.',
        linkLabel: 'Shop power & solar',
        href: '/products?category=power-and-solar-solutions',
      },
      {
        title: 'Movie nights game days big sound',
        audience: 'For Families & Entertainment Lovers',
        description:
          'Smart TVs, speakers, headphones and smart-home picks that turn an ordinary evening into everyone’s favourite part of the day.',
        linkLabel: 'Shop home & entertainment',
        href: '/products?category=smart-home-and-entertainment',
      },
    ],
  },
  whyShop: {
    eyebrow: 'Why Blazing Gadgets Hub',
    title: 'Why Smart Shoppers Keep Coming Back',
    intro:
      'No hidden fees, no fake stock counts, no ‘sorry, it’s not available’ after you’ve paid. Just honest tech shopping, built for how Nigeria buys.',
    primaryLabel: 'Contact Us',
    primaryHref: '/contact',
    whatsappLabel: 'WhatsApp us',
    items: [
      {
        title: 'No hidden fees ever',
        body: 'Every price you see is in Naira and means what it says. Delivery cost is shown before you pay — no surprises at the door.',
      },
      {
        title: 'Pay your way — including on delivery',
        body: 'Card, bank transfer or pay on delivery. Payments are verified on our servers, and we never store your card details.',
      },
      {
        title: 'You know exactly what you’re buying',
        body: 'Clear specs, what’s in the box and what it works with — so you don’t get home to an unpleasant surprise.',
      },
      {
        title: 'Delivered to your door, nationwide',
        body: 'Lagos or anywhere in Nigeria — delivery options and timelines are confirmed at checkout before you pay.',
      },
      {
        title: 'Talk to a human, not a bot',
        body: 'Questions before you buy? Reach real people on WhatsApp or by phone for honest advice on what fits your needs and budget.',
      },
      {
        title: 'Policies in plain English',
        body: 'Shipping, returns, warranty and privacy are written clearly, so you know where you stand before you spend a naira.',
      },
    ],
  },
  testimonials: {
    eyebrow: 'Customer Stories',
    title: 'What Our Customers Say',
  },
  social: {
    eyebrow: '@blazinggadgetshub',
    title: 'Tech Tips, Setups & Updates',
  },
  newsletter: {
    eyebrow: 'Deals Before They Sell Out',
    title: 'Get New Stock & Price Drops First',
    body: 'Join the list and we’ll tell you when fresh gadgets land or prices drop — one straight-to-the-point email, never spam. Unsubscribe anytime.',
    placeholder: 'Your email address',
    buttonText: 'Send Me Deals',
    successText: 'You’re in. Watch your inbox for new stock and price drops.',
    consentLabel:
      'Yes, email me new arrivals and price drops from Blazing Gadgets Hub. I can unsubscribe at any time.',
    mockupEyebrow: 'Deals first',
    mockupTitle: 'New stock & price drops',
    mockupNote: 'One email. Zero spam.',
  },
  support: {
    eyebrow: 'We’ve got you',
    title: 'Not sure which gadget is right for you?',
    body: 'Tell us how you’ll use it and your budget — we’ll recommend what fits and confirm delivery to your city before you pay.',
    primaryLabel: 'Contact Us',
    primaryHref: '/contact',
    whatsappLabel: 'Chat on WhatsApp',
  },
};

export const DEFAULT_FOOTER_CONTENT: FooterContent = {
  description:
    'Bringing you practical technology for everyday living — with clear Naira pricing, honest product details and delivery across Nigeria.',
  shopTitle: 'Shop',
  shopAllLabel: 'All Products',
  companyTitle: 'Company',
  companyLinks: [
    { label: 'About Us', href: '/about' },
    { label: 'Contact', href: '/contact' },
    { label: 'FAQ', href: '/faq' },
    { label: 'My Account', href: '/account' },
    { label: 'Wishlist', href: '/account/wishlist' },
    { label: 'Track Order', href: '/order-lookup' },
  ],
  helpTitle: 'Help & Policies',
  helpLinks: [
    { label: 'Shipping & Delivery', href: '/policies/shipping' },
    { label: 'Returns & Refunds', href: '/policies/returns' },
    { label: 'Warranty Policy', href: '/policies/warranty' },
    { label: 'Privacy Policy', href: '/policies/privacy' },
    { label: 'Terms & Conditions', href: '/policies/terms' },
  ],
  payments: [
    'Paystack',
    'Flutterwave',
    'Bank Transfer',
    'Pay on Delivery',
    'Visa / Mastercard via payment partners',
  ],
  rightsText: 'All rights reserved.',
};

/** Scrolling payment + delivery policy notices for the top strip (CG checkout-marquee style). */
export const DEFAULT_DELIVERY_NOTICES: string[] = [
  'Door delivery rates per state from Lagos across all 36 states and the FCT. See our Shipping & Delivery policy.',
  'Pay on Delivery outside Lagos: pay the delivery fee online by card before dispatch; the balance is paid on delivery.',
  'Keep your phone available, our team will call to confirm your order before dispatch.',
];

export const DEFAULT_NAVIGATION_CONTENT: NavigationContent = {
  links: [
    { label: 'Home', href: '/' },
    { label: 'Shop', href: '/products' },
    { label: 'Categories', href: '/categories' },
    { label: 'Deals', href: '/products?deals=true' },
    { label: 'About Us', href: '/about' },
    { label: 'Contact', href: '/contact' },
  ],
  primaryLinks: [
    { label: 'Home', href: '/' },
    { label: 'Deals', href: '/deals' },
    { label: 'Support', href: '/faq' },
    { label: 'Contact Us', href: '/contact' },
  ],
  ui: {
    viewAllCategories: 'View all categories',
    shopByCategory: 'Shop by Category',
    signIn: 'Sign In / Register',
    myAccount: 'My Account',
    wishlist: 'Wishlist',
    admin: 'Admin',
    allCategories: 'All Categories',
    searchPlaceholder: 'Search products, brands and categories',
    searchButton: 'Search',
    savedLabel: 'Saved',
    accountCaption: 'Account',
    cartCaption: 'Your cart',
    cartLabel: 'Cart',
    trackOrder: 'Track Order',
    browseCategoriesTitle: 'Browse all categories',
    browseCategoriesSubtitle: 'Find the right product by what you need it for.',
    categoriesEmptyText: 'Categories will appear here once they are added.',
    subcategoryEmptyText: 'Choose a subcategory to browse.',
    viewAllPrefix: 'View all',
    mobileMenuIntro: 'Practical technology, clear Naira pricing and delivery across Nigeria.',
    mobileHelpTitle: 'Need a hand choosing?',
    mobileHelpBody: 'Confirm availability, compatibility or delivery before you order.',
    whatsappLabel: 'WhatsApp',
    contactLabel: 'Contact us',
  },
};

export const DEFAULT_ABOUT_CONTENT: AboutContent = {
  eyebrow: 'About Blazing Gadgets Hub',
  title: 'Smart Tech. Better Life.',
  intro:
    'Blazing Gadgets Hub is a Nigerian gadget and electronics store built to make everyday technology easier to understand, compare and buy. We serve students, young professionals, remote workers, small business owners, tech enthusiasts and families with practical devices and clear information.\n\nWe focus on transparent Naira pricing, honest product details, dependable support and straightforward delivery across Nigeria.',
  image_url: '',
  image_alt: 'Blazing Gadgets Hub',
  valuesEyebrow: 'What We Stand For',
  valuesTitle: 'Our Promise to Customers',
  values: [
    {
      title: 'Clear Information',
      body: 'We explain what a product is, the problem it solves, who it suits, what comes in the box and what to confirm before buying.',
    },
    {
      title: 'Honest Availability',
      body: 'We distinguish between items in stock and items available through our suppliers so you know when availability needs confirmation.',
    },
    {
      title: 'Customer First Support',
      body: 'Questions about compatibility, delivery or an order can be sent to our team by phone, WhatsApp or our contact form.',
    },
  ],
  ctaTitle: 'Ready to find your next everyday gadget?',
  ctaBody:
    'Browse our catalogue or talk to our team about availability, compatibility and delivery across Nigeria.',
  cta_text: 'Shop All Products',
  cta_link: '/products',
  secondaryCtaText: 'Contact Us',
  secondaryCtaLink: '/contact',
};

export const DEFAULT_FAQ_CONTENT: FaqContent = {
  eyebrow: 'Help Centre',
  title: 'Frequently Asked Questions',
  emptyText: 'No questions have been added yet.',
  helpTitle: 'Still need help?',
  helpBody:
    'Our team can help confirm product availability, compatibility, payment options or delivery before you order.',
  whatsappLabel: 'WhatsApp Enquiry',
  contactLabel: 'Contact Us',
  items: [
    {
      q: 'How do I know if a product is available?',
      a: 'Each product page shows whether an item is In Stock, Supplier Available, or Out of Stock. Supplier Available means we confirm stock and delivery timing with our supplier after you place your order.',
    },
    {
      q: 'What payment methods do you support?',
      a: 'Checkout shows the payment methods enabled for our store, including Paystack card payments, Flutterwave, bank transfer and Pay on Delivery where available. With Pay on Delivery, you fill a short delivery form and continue on WhatsApp to confirm your order, then pay when it arrives. Pay on Delivery orders outside Lagos require the delivery fee to be paid online by card before dispatch; the balance is paid on delivery.',
    },
    {
      q: 'How much does delivery cost?',
      a: 'Door delivery is priced for each of the 36 states and the FCT based on its route from Lagos. Small and medium items are charged the state route rate for one item, or double that rate when two or more are ordered. Heavy items in Appliances, Electronics and Solar & Power (estimated at 15 kg or more, such as fridges, washing machines, air conditioners and generators) are charged a flat ₦7,150 per item to Middle Belt / North Central states and ₦8,650 per item to Far North states; to other states they are charged the normal route rate per item. Lagos starts at ₦2,000. Choose your state on a product page or at checkout to see your exact delivery fee before you pay.',
    },
    {
      q: 'How does Pay on Delivery work outside Lagos?',
      a: 'For Pay on Delivery orders outside Lagos, the delivery fee is paid online by debit or credit card through Paystack before dispatch. The remaining balance (items and any other charges) is paid to the delivery agent when your order arrives.',
    },
    {
      q: 'Can I order without creating an account?',
      a: 'Yes. Guest checkout is available. You can also create an account to keep track of your orders, saved addresses and wishlist.',
    },
    {
      q: 'How do returns and warranty work?',
      a: 'Please review our Returns & Refund Policy and Warranty Policy pages for the full details. Warranty terms depend on the specific product and are listed on the product page where provided.',
    },
    {
      q: 'How can I reach customer support?',
      a: 'Use the Contact page, call us, or message us on WhatsApp using the support button on the site. We will respond as soon as possible.',
    },
  ],
};

export const DEFAULT_CONTACT_CONTENT: ContactContent = {
  eyebrow: 'Contact Us',
  title: 'We Are Here to Help',
  intro:
    'Questions about a product, compatibility, delivery or an existing order? Send us a message and our team will get back to you.',
  phoneCardLabel: 'Call us',
  whatsappCardLabel: 'WhatsApp enquiries & shopping assistance',
  emailCardLabel: 'Email',
  addressCardLabel: 'Visit us',
  formTitle: 'Send us a message',
  messageLabel: 'Message',
  messagePlaceholder: 'Tell us what product or support you need help with.',
  submitLabel: 'Send Message',
  successTitle: 'Message Received',
  successBody: 'Thank you for reaching out. Our team will reply using the contact details you provided.',
  successLinkLabel: 'Continue shopping',
};

export const DEFAULT_POLICIES_CONTENT: PoliciesContent = {
  sidebarTitle: 'Policies',
  lastUpdatedLabel: 'Last Updated:',
  support: {
    textBefore: 'Have a question about this policy?',
    linkLabel: 'Contact our support team',
    linkHref: '/contact',
    textAfter: '.',
  },
  shipping: {
    title: 'Shipping & Delivery Policy',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Delivery Coverage',
        body: 'We deliver by door delivery to all 36 states and the FCT. Each state (and Borno/Maiduguri separately) has its own route rate based on road distance from our Lagos hub. Your exact delivery fee is shown at checkout before you place an order.',
      },
      {
        heading: 'Order Processing',
        body: 'Orders are reviewed after they are placed. For items marked Supplier Available, we confirm stock and delivery timing with our supplier before dispatch. We will contact you if there is any change to your order.',
      },
      {
        heading: 'Delivery Charges & Timing',
        body: 'Door delivery is charged once per order using your state route rate. A single small or medium item is charged the route rate; two or more small or medium items are charged double the route rate. Heavy items in the Appliances, Electronics and Solar & Power categories with an estimated weight of 15 kg or more (such as fridges, freezers, washing machines, air conditioners and generators) are charged a flat ₦7,150 per item to Middle Belt / North Central states and ₦8,650 per item to Far North states. Heavy items sent to Lagos, South West, South East or South South are charged the normal state route rate per item. Delivery timelines start after order confirmation.',
      },
      {
        heading: 'Payment on Delivery',
        body: 'Pay on Delivery within Lagos lets you pay the full order total when your order arrives. For Pay on Delivery outside Lagos, the delivery fee must be paid online by card through Paystack before dispatch; the remaining balance is paid on delivery. Bank transfer and online card orders pay the full total upfront.',
      },
      {
        heading: 'Order Updates',
        body: 'You can follow your order status from your account order history or the order confirmation page. Tracking details are added when an order is dispatched where a tracking service is available.',
      },
    ],
  },
  returns: {
    title: 'Returns & Refund Policy',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Requesting a Return',
        body: 'If you receive an item that is damaged, defective or different from what you ordered, contact us as soon as possible after delivery with your order number and clear photos of the item and packaging.',
      },
      {
        heading: 'Eligibility',
        body: 'Returned items should be in their original condition with accessories and packaging included. Items that have been physically damaged after delivery or used in a way that prevents resale may not be eligible.',
      },
      {
        heading: 'Refunds',
        body: 'Once a return is received and inspected, approved refunds are sent back through the original payment method or by bank transfer where appropriate. We will confirm the refund amount and timing with you before processing.',
      },
      {
        heading: 'Need Help?',
        body: 'Contact our support team for any return question before sending an item back so we can guide you on the correct return process.',
      },
    ],
  },
  warranty: {
    title: 'Warranty Policy',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Product-Specific Warranty',
        body: 'Warranty coverage depends on the product and brand. Where warranty information is provided, it is listed on the product page and may be backed by the manufacturer or distributor.',
      },
      {
        heading: 'Warranty Claims',
        body: 'To make a warranty claim, contact us with your order number, a description of the issue and photos or a short video showing the problem. We will review the claim and guide you on inspection, repair or replacement options.',
      },
      {
        heading: 'What Is Not Covered',
        body: 'Warranty does not cover accidental damage, liquid damage, unauthorized repairs, or normal wear and tear unless stated otherwise by the manufacturer.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Information We Collect',
        body: 'We collect the information you provide at checkout, when creating an account, contacting support or subscribing to updates. This may include your name, email address, phone number, delivery address and order details.',
      },
      {
        heading: 'How We Use Your Information',
        body: 'Your information is used to process orders, arrange delivery, provide customer support, prevent fraud and send updates you have agreed to receive.',
      },
      {
        heading: 'Payment Security',
        body: 'Card payments are processed by our payment providers. We do not store raw card numbers on our servers. Bank transfer confirmations are reviewed by our team before an order is marked paid.',
      },
      {
        heading: 'Your Choices',
        body: 'You can unsubscribe from marketing emails at any time and contact us to request access to or correction of your account information.',
      },
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    updated: 'December 2026',
    sections: [
      {
        heading: 'Orders & Availability',
        body: 'All orders are subject to review and availability. Prices are shown in Naira and may change without notice. An order is not confirmed as paid until payment has been verified by our team or payment provider.',
      },
      {
        heading: 'Product Information',
        body: 'We work to describe products accurately. Where availability or delivery timing depends on a supplier, we confirm details with you before fulfillment.',
      },
      {
        heading: 'Acceptable Use',
        body: 'You agree not to misuse this website, submit false orders, attempt to interfere with checkout or submit misleading content.',
      },
      {
        heading: 'Contact',
        body: 'For questions about these terms, please contact us using the details on our Contact page.',
      },
    ],
  },
};

export const DEFAULT_SHOP_CONTENT: ShopContent = {
  allProductsTitle: 'Shop All Products',
  allProductsBreadcrumb: 'Shop',
  shopBreadcrumb: 'Shop',
  dealsTitle: 'Deals & Promotions',
  dealsBreadcrumb: 'Deals',
  searchTitlePrefix: 'Search results for',
  searchBreadcrumbPrefix: 'Search:',
  emptyTitle: 'No products match your filters',
  emptyBody: 'Try removing a filter or searching for a different term. New products are added regularly.',
  clearFiltersLabel: 'Clear filters',
  browseCategoriesLabel: 'Browse Categories',
  resultsSingular: 'product found',
  resultsPlural: 'products found',
  categoriesPage: {
    eyebrow: 'Browse the Store',
    title: 'Shop by Category',
    intro: 'Find the right phones, laptops, electronics, appliances, solar and power gear, and storage or networking devices for how you live, work and unwind.',
    emptyText: 'Categories will appear here once they are added.',
    productSingular: 'product',
    productPlural: 'products',
    browseLabel: 'Browse category',
  },
};

export const DEFAULT_PRODUCT_CONTENT: ProductContent = {
  breadcrumbShopLabel: 'Shop',
  imageFallbackText: 'Product images coming soon',
  quantityLabel: 'Quantity',
  addToCartLabel: 'Add to Cart',
  buyNowLabel: 'Buy Now',
  outOfStockLabel: 'Out of Stock',
  whatsappEnquiryLabel: 'WhatsApp Enquiry',
  secureNote: 'Secure checkout — we never store card details',
  deliveryNote: 'Door delivery from ₦2,000',
  overviewTitle: 'Product Overview',
  overviewEmpty:
    'A detailed description for this product has not been added yet. Contact our team if you need more information before ordering.',
  useCasesTitle: 'Everyday Use Cases',
  featuresTitle: 'Key Features',
  specsTitle: 'Technical Specifications',
  compatibilityTitle: 'Compatibility',
  boxTitle: "What's in the Box",
  reviewsTitle: 'Customer Reviews',
  reviewsEmpty:
    'There are no customer reviews for this product yet. If you have bought and used it, share your experience to help others.',
  writeReviewTitle: 'Write a Review',
  noReviewsYet: 'No customer reviews yet',
  signInPrompt: 'Please sign in to submit a review.',
  submitReviewLabel: 'Submit Review',
  warrantyTitle: 'Warranty & Returns',
  warrantyDefault:
    'Warranty information for this product has not been provided yet. Please contact our team to confirm the warranty arrangement before purchase.',
  warrantyLinkLabel: 'Read Warranty Policy',
  deliveryTitle: 'Delivery Information',
  deliveryDefault:
    'Door delivery fees depend on your delivery state and are shown on this page before checkout. Delivery timing is confirmed by our team after order review.',
  deliveryLinkLabel: 'Read Shipping Policy',
  paymentTitle: 'Payment & Support',
  paymentPoints: [
    'Pay securely with Paystack, Flutterwave or bank transfer where available.',
    'Payment is verified before orders are confirmed.',
    'Questions? Reach us on {phone} or WhatsApp.',
  ],
  relatedEyebrow: 'You May Also Like',
  relatedTitle: 'Related Products',
  relatedLinkLabel: 'Shop all',
};

export const DEFAULT_CART_CONTENT: CartContent = {
  title: 'Shopping Cart',
  emptyTitle: 'Your Cart is Empty',
  emptyBody:
    'Discover practical technology for everyday living — from laptops and phones to power solutions and smart accessories.',
  emptyCta: 'Start Shopping',
  continueLabel: 'Continue shopping',
  summaryTitle: 'Order Summary',
  couponPlaceholder: 'Coupon code',
  notice: 'Final pricing, delivery fees and any coupon discount are confirmed securely on the checkout step.',
};

export const DEFAULT_CHECKOUT_CONTENT: CheckoutContent = {
  emptyTitle: 'Your cart is empty',
  emptyBody: 'Add products to your cart before proceeding to checkout.',
  emptyCta: 'Browse Products',
  title: 'Secure Checkout',
  accountNote: 'Your order will also appear in your account history.',
  guestNote: 'Guest checkout — no account required.',
  deliveryStepLabel: 'Delivery',
  paymentStepLabel: 'Payment',
  contactTitle: 'Contact & Delivery Details',
  contactBody: 'We use these details to confirm your order and arrange delivery within Nigeria.',
  paymentTitle: 'Payment Method',
  paymentBody: 'Payments are verified securely on our server before orders are confirmed.',
  noPaymentsTitle: 'Online payment is not available yet',
  noPaymentsBody:
    'Our payment methods are being configured. Please contact us to complete your order by phone or WhatsApp and our team will assist you.',
  bankTransferDetailsTitle: 'Bank transfer details',
  bankTransferNote:
    'After placing your order, you will receive your order number to use as the transfer reference and a form to submit your transfer details for verification.',
  bankTransferPendingNote:
    'Your order will be marked as awaiting payment until our team verifies your transfer.',
  gatewayPendingNote:
    'Your order is only confirmed after payment is verified by our server with the payment provider.',
  payOnDeliveryNote:
    'Pay with cash or bank transfer when your order is delivered. You will fill a short delivery form next, then continue with us on WhatsApp to confirm delivery.',
  payOnDeliveryFormTitle: 'Pay on Delivery Details',
  payOnDeliveryFormBody:
    'Confirm your delivery details below. When you submit, we will open WhatsApp with your order summary so our team can confirm your delivery. You pay when the order arrives.',
  payOnDeliveryAmountLabel: 'Amount due on delivery',
  payOnDeliverySubmitLabel: 'Submit & Continue to WhatsApp',
  payOnDeliveryFormNote:
    'You will not be charged online. Please have the exact total ready for the delivery agent, or ask about transfer on delivery via WhatsApp.',
  summaryTitle: 'Order Summary',
  totalNote: 'Prices are in Nigerian Naira. Final totals are verified by our server when you place the order.',
  pickupLabel: 'Pickup at store',
};

export const DEFAULT_ORDER_CONTENT: OrderContent = {
  lookupTitle: 'Track Your Order',
  lookupIntro:
    'Enter your order number and the email address you used at checkout to view your order status, payment confirmation and delivery updates.',
  lookupOrderLabel: 'Order Number',
  lookupOrderPlaceholder: 'e.g. ORD-10002',
  lookupEmailLabel: 'Email Address Used at Checkout',
  lookupEmailPlaceholder: 'you@example.com',
  lookupButton: 'Track My Order',
  lookupLoading: 'Looking up order…',
  lookupPrivacyNote:
    'For your privacy, we only reveal order details when both the order number and checkout email address match.',
  lookupNotFoundError: 'We could not find that order. Please check your details.',
  verifyButton: 'Verify Payment Status',
  verifyChecking: 'Checking payment…',
  verifyConfirmedMessage: 'Payment confirmed! Refreshing your order status…',
  verifyPendingMessage:
    'We have not received a successful confirmation yet. If you have completed payment, please wait a moment and check again.',
  bankFormTitle: 'Already made the transfer? Submit your payment details for verification.',
  bankPayerLabel: 'Name on the transferring account',
  bankPayerPlaceholder: 'e.g. Adaeze Okafor',
  bankRefLabel: 'Transfer reference / narration',
  bankRefPlaceholder: 'Reference shown on your bank receipt',
  bankProofLabel: 'Link to payment receipt (optional)',
  bankProofPlaceholder: 'https://...',
  bankProofNote:
    'Upload your receipt to a file sharing service and paste the link here, or send it to us on WhatsApp. A receipt alone does not confirm payment — our team verifies every transfer.',
  bankNoteLabel: 'Note (optional)',
  bankNotePlaceholder: 'Anything else we should know about your transfer',
  bankSubmitLabel: 'Submit Transfer Details',
  bankReceivedTitle: 'Transfer details received',
  bankReceivedBody:
    'Our team will verify your bank transfer and confirm your order. Keep your order number handy for any follow-up.',
  lookupAccountPrompt: 'Have an account?',
  lookupAccountLinkLabel: 'View your order history',
  accessTitle: 'Order access required',
  accessBody:
    'For your privacy, order details are only shown through your secure order link. If you have an order number and the email address used at checkout, you can retrieve your order status below.',
  accessTrackLabel: 'Track My Order',
  accessContactLabel: 'Contact Support',
  paidTitle: 'Thank you! Your payment is confirmed.',
  paidBody:
    'Our team will contact you using the details you provided to confirm delivery arrangements. You can track your order status below.',
  failedTitle: 'We could not confirm your payment',
  failedBody:
    'The payment attempt was not successful. You can try verifying again or contact our support team for help completing payment.',
  bankTransferReceivedTitle: 'Your order has been received',
  bankTransferReceivedBody:
    'Please complete your bank transfer using the details below. Your order is confirmed once our team verifies the payment.',
  gatewayPendingTitle: 'Your order is awaiting payment confirmation',
  gatewayPendingBody:
    'If you have completed payment, use the button below to verify its status. Your order is confirmed only after payment is verified with the payment provider.',
  payOnDeliveryTitle: 'Your Pay on Delivery order has been received',
  payOnDeliveryBody:
    'We have received your order. Continue with us on WhatsApp so our team can confirm your delivery details and preferred time. You pay with cash or bank transfer when your order arrives.',
  payOnDeliveryWhatsappLabel: 'Continue on WhatsApp',
  payOnDeliveryAmountLabel: 'Amount due on delivery',
  paymentVerificationTitle: 'Payment Verification',
  paymentVerificationBody:
    'If you have completed payment with the provider below, click the button and we will confirm it directly with the provider.',
  bankTransferDetailsTitle: 'Bank Transfer Details',
  bankTransferFallbackBody:
    'Bank transfer details will be provided by our team. Please contact us using the details below.',
  progressTitle: 'Order Progress',
  progressEmpty: 'No updates yet.',
  deliveryTitle: 'Delivery Information',
  summaryTitle: 'Order Summary',
  helpTitle: 'Need help with this order?',
  helpBody: 'When you contact us, quote your order number:',
  helpWhatsappLabel: 'WhatsApp Order Support',
  helpTrackLabel: 'Track another order',
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Recursively fills missing keys from defaults. Arrays are always taken from
 * the stored value (so an intentionally emptied list stays empty).
 */
export function mergePageContent<T>(defaults: T, stored: unknown): T {
  if (Array.isArray(defaults)) {
    return (Array.isArray(stored) ? stored : defaults) as T;
  }
  if (isPlainObject(defaults) && isPlainObject(stored)) {
    const result: Record<string, unknown> = { ...stored };
    for (const key of Object.keys(defaults)) {
      result[key] =
        key in stored
          ? mergePageContent((defaults as Record<string, unknown>)[key], stored[key])
          : (defaults as Record<string, unknown>)[key];
    }
    return result as T;
  }
  return (stored === undefined || stored === null ? defaults : stored) as T;
}
