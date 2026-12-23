import type {
  Category,
  HeroSlide,
  Product,
  PromoBanner,
  ShippingMethod,
  SiteSettings,
  SocialPost,
  Testimonial,
} from '@/types';

/**
 * Fallback values are used ONLY when Supabase environment variables are missing
 * (local design preview). No products, testimonials, social posts, hero slides,
 * or promotions are fabricated here.
 */
export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  id: 'default-settings',
  site_name: 'Blazing Gadgets Hub',
  tagline: 'Smart Tech. Better Life.',
  logo_url: null,
  logo_inverted_url: null,
  favicon_url: null,
  contact_email: 'blazinggadgetshub@gmail.com',
  contact_phone: '07068591426',
  business_address: '',
  currency_code: 'NGN',
  currency_symbol: '₦',
  tax_rate: 0,
  tax_inclusive: true,
  announcement_bar_active: true,
  announcement_bar_text: 'Smart tech for everyday life — nationwide delivery across Nigeria',
  announcement_bar_link: '/products',
  announcement_bar_color: '#5B2E91',
  social_instagram: null,
  social_facebook: null,
  social_twitter: null,
  social_tiktok: null,
  social_youtube: null,
  whatsapp_number: '08155226707',
  whatsapp_enquiry_template:
    'Hello Blazing Gadgets Hub, I am interested in {product}. Kindly confirm availability, current price and delivery options.',
  business_hours: null,
  bank_name: null,
  bank_account_name: null,
  bank_account_number: null,
  bank_transfer_instructions: null,
  paystack_enabled: true,
  flutterwave_enabled: true,
  bank_transfer_enabled: true,
  pay_on_delivery_enabled: true,
  pay_on_delivery_note: null,
  updated_at: new Date().toISOString(),
};

export const DEFAULT_HERO_SLIDES: HeroSlide[] = [];

export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 'cat-computers',
    name: 'Computing',
    slug: 'computing',
    description: 'Laptops and laptop & computer accessories for study, work and business.',
    image_url: null,
    parent_id: null,
    sort_order: 0,
    created_at: new Date().toISOString(),
  },
  {
    id: 'cat-phones',
    name: 'Phones and Tablets',
    slug: 'phones-and-tablets',
    description: 'Smartphones, tablets and mobile accessories for everyday connection.',
    image_url: null,
    parent_id: null,
    sort_order: 1,
    created_at: new Date().toISOString(),
  },
  {
    id: 'cat-power',
    name: 'Power and Solar Solutions',
    slug: 'power-and-solar-solutions',
    description: 'Power banks, chargers, solar, inverters and backup power options for Nigerian homes and workplaces.',
    image_url: null,
    parent_id: null,
    sort_order: 2,
    created_at: new Date().toISOString(),
  },
  {
    id: 'cat-accessories',
    name: 'Accessories and Connectivity',
    slug: 'accessories-and-connectivity',
    description: 'Cables, adapters, hubs, storage, networking and everyday tech accessories.',
    image_url: null,
    parent_id: null,
    sort_order: 3,
    created_at: new Date().toISOString(),
  },
  {
    id: 'cat-audio',
    name: 'Audio and Wearables',
    slug: 'audio-and-wearables',
    description: 'Speakers, headphones, earbuds, smartwatches and wearable technology.',
    image_url: null,
    parent_id: null,
    sort_order: 4,
    created_at: new Date().toISOString(),
  },
  {
    id: 'cat-smart-home',
    name: 'Smart Home and Entertainment',
    slug: 'smart-home-and-entertainment',
    description: 'Smart home devices, TVs, home theatre, gaming and streaming essentials.',
    image_url: null,
    parent_id: null,
    sort_order: 5,
    created_at: new Date().toISOString(),
  },
];

export const DEFAULT_PRODUCTS: Product[] = [];

export const DEFAULT_PROMO_BANNER: PromoBanner | null = null;

export const DEFAULT_TESTIMONIALS: Testimonial[] = [];

export const DEFAULT_SOCIAL_POSTS: SocialPost[] = [];

/**
 * Location-based door delivery rates derived from Jumia Delivery's published
 * small-package rates plus a flat ₦1,500 markup (see lib/delivery-zones.ts).
 * Keep names aligned with DELIVERY_ZONES and migration 014.
 */
export const DEFAULT_SHIPPING_METHODS: ShippingMethod[] = [
  {
    id: 'ship-lagos',
    name: 'Lagos Delivery',
    description:
      'Door delivery within Lagos. Final delivery cost may be confirmed for special locations.',
    price: 2900,
    estimated_delivery: '1–2 business days after order confirmation',
    free_shipping_threshold: 250000,
    is_active: true,
    sort_order: 0,
  },
  {
    id: 'ship-abuja',
    name: 'Abuja (FCT) Delivery',
    description:
      'Door delivery to Abuja (FCT). Final delivery cost may be confirmed for special locations.',
    price: 3200,
    estimated_delivery: '2–3 business days after order confirmation',
    free_shipping_threshold: 350000,
    is_active: true,
    sort_order: 1,
  },
  {
    id: 'ship-port-harcourt',
    name: 'Port Harcourt (Rivers) Delivery',
    description:
      'Door delivery to Port Harcourt and Rivers State. Final delivery cost may be confirmed for special locations.',
    price: 3200,
    estimated_delivery: '2–3 business days after order confirmation',
    free_shipping_threshold: 350000,
    is_active: true,
    sort_order: 2,
  },
  {
    id: 'ship-aba',
    name: 'Aba (Abia) Delivery',
    description:
      'Door delivery to Aba and Abia State. Final delivery cost may be confirmed for special locations.',
    price: 3100,
    estimated_delivery: '3–4 business days after order confirmation',
    free_shipping_threshold: 350000,
    is_active: true,
    sort_order: 3,
  },
  {
    id: 'ship-kano',
    name: 'Kano Delivery',
    description:
      'Door delivery to Kano State. Final delivery cost may be confirmed for special locations.',
    price: 3100,
    estimated_delivery: '3–5 business days after order confirmation',
    free_shipping_threshold: 350000,
    is_active: true,
    sort_order: 4,
  },
  {
    id: 'ship-other-states',
    name: 'Nationwide Delivery (Other States)',
    description:
      'Door delivery to other Nigerian states. Final delivery cost may be confirmed for special locations.',
    price: 3100,
    estimated_delivery: '3–5 business days after order confirmation',
    free_shipping_threshold: 350000,
    is_active: true,
    sort_order: 5,
  },
  {
    id: 'ship-pickup',
    name: 'Pickup (Lagos)',
    description: 'Pickup arrangement at our Lagos pickup point, confirmed by our team after order review.',
    price: 0,
    estimated_delivery: 'Pickup details confirmed after order review',
    free_shipping_threshold: null,
    is_active: true,
    sort_order: 6,
  },
];
