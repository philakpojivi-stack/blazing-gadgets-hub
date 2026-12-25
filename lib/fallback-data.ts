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
    id: 'cat-electronics',
    name: 'Electronics',
    slug: 'electronics',
    description:
      'Phones, laptops, audio, TVs, smart home, power and connectivity for home, work and play.',
    image_url: null,
    parent_id: null,
    sort_order: 0,
    created_at: new Date().toISOString(),
  },
  {
    id: 'cat-household-office',
    name: 'Household & Office Items',
    slug: 'household-and-office',
    description:
      'Practical household, kitchen, cleaning and office essentials for everyday living and work.',
    image_url: null,
    parent_id: null,
    sort_order: 1,
    created_at: new Date().toISOString(),
  },
  {
    id: 'cat-computers',
    name: 'Computing',
    slug: 'computing',
    description: 'Laptops and laptop & computer accessories for study, work and business.',
    image_url: null,
    parent_id: 'cat-electronics',
    sort_order: 0,
    created_at: new Date().toISOString(),
  },
  {
    id: 'cat-phones',
    name: 'Phones and Tablets',
    slug: 'phones-and-tablets',
    description: 'Smartphones, tablets and mobile accessories for everyday connection.',
    image_url: null,
    parent_id: 'cat-electronics',
    sort_order: 1,
    created_at: new Date().toISOString(),
  },
  {
    id: 'cat-power',
    name: 'Power and Solar Solutions',
    slug: 'power-and-solar-solutions',
    description:
      'Power banks, chargers, solar, inverters and backup power options for Nigerian homes and workplaces.',
    image_url: null,
    parent_id: 'cat-electronics',
    sort_order: 2,
    created_at: new Date().toISOString(),
  },
  {
    id: 'cat-accessories',
    name: 'Accessories and Connectivity',
    slug: 'accessories-and-connectivity',
    description: 'Cables, adapters, hubs, storage, networking and everyday tech accessories.',
    image_url: null,
    parent_id: 'cat-electronics',
    sort_order: 3,
    created_at: new Date().toISOString(),
  },
  {
    id: 'cat-audio',
    name: 'Audio and Wearables',
    slug: 'audio-and-wearables',
    description: 'Speakers, headphones, earbuds, smartwatches and wearable technology.',
    image_url: null,
    parent_id: 'cat-electronics',
    sort_order: 4,
    created_at: new Date().toISOString(),
  },
  {
    id: 'cat-smart-home',
    name: 'Smart Home and Entertainment',
    slug: 'smart-home-and-entertainment',
    description: 'Smart home devices, TVs, home theatre, gaming and streaming essentials.',
    image_url: null,
    parent_id: 'cat-electronics',
    sort_order: 5,
    created_at: new Date().toISOString(),
  },
  {
    id: 'cat-home-appliances',
    name: 'Home Appliances',
    slug: 'home-appliances',
    description: 'Fans, cooling, water and small appliances that make daily home life easier.',
    image_url: null,
    parent_id: 'cat-household-office',
    sort_order: 0,
    created_at: new Date().toISOString(),
  },
  {
    id: 'cat-kitchen-dining',
    name: 'Kitchen and Dining',
    slug: 'kitchen-and-dining',
    description: 'Cookware, food preparation, storage and dining essentials for everyday meals.',
    image_url: null,
    parent_id: 'cat-household-office',
    sort_order: 1,
    created_at: new Date().toISOString(),
  },
  {
    id: 'cat-cleaning-laundry',
    name: 'Cleaning and Laundry',
    slug: 'cleaning-and-laundry',
    description: 'Cleaning tools, laundry care, storage and household supplies.',
    image_url: null,
    parent_id: 'cat-household-office',
    sort_order: 2,
    created_at: new Date().toISOString(),
  },
  {
    id: 'cat-home-essentials',
    name: 'Home Essentials',
    slug: 'home-essentials',
    description: 'Lighting, organization, decor and practical items for everyday living.',
    image_url: null,
    parent_id: 'cat-household-office',
    sort_order: 3,
    created_at: new Date().toISOString(),
  },
  {
    id: 'cat-office-supplies',
    name: 'Office Supplies',
    slug: 'office-supplies',
    description: 'Stationery, paper, filing and everyday office consumables.',
    image_url: null,
    parent_id: 'cat-household-office',
    sort_order: 4,
    created_at: new Date().toISOString(),
  },
  {
    id: 'cat-office-equipment',
    name: 'Office Equipment and Furniture',
    slug: 'office-equipment-and-furniture',
    description:
      'Desks, chairs, printers, shredders and equipment for productive workspaces.',
    image_url: null,
    parent_id: 'cat-household-office',
    sort_order: 5,
    created_at: new Date().toISOString(),
  },
];

export const DEFAULT_PRODUCTS: Product[] = [];

export const DEFAULT_PROMO_BANNER: PromoBanner | null = null;

export const DEFAULT_TESTIMONIALS: Testimonial[] = [];

export const DEFAULT_SOCIAL_POSTS: SocialPost[] = [];

/**
 * Regional door delivery rates (see lib/delivery-zones.ts).
 * Keep names aligned with DELIVERY_ZONES and migration 017.
 */
export const DEFAULT_SHIPPING_METHODS: ShippingMethod[] = [
  {
    id: 'ship-lagos',
    name: 'Lagos Delivery',
    description:
      'Door delivery within Lagos. Final delivery cost may be confirmed for special locations.',
    price: 2000,
    estimated_delivery: '1–2 business days after order confirmation',
    free_shipping_threshold: 250000,
    is_active: true,
    sort_order: 0,
  },
  {
    id: 'ship-south-middle',
    name: 'South & Middle Belt Delivery',
    description:
      'Door delivery to South East, South West, South South and Middle Belt states. Final delivery cost may be confirmed for special locations.',
    price: 5000,
    estimated_delivery: '2–4 business days after order confirmation',
    free_shipping_threshold: 350000,
    is_active: true,
    sort_order: 1,
  },
  {
    id: 'ship-far-north',
    name: 'Far North Delivery',
    description:
      'Door delivery to Far North states. Final delivery cost may be confirmed for special locations.',
    price: 7500,
    estimated_delivery: '3–5 business days after order confirmation',
    free_shipping_threshold: 350000,
    is_active: true,
    sort_order: 2,
  },
  {
    id: 'ship-pickup',
    name: 'Pickup (Lagos)',
    description: 'Pickup arrangement at our Lagos pickup point, confirmed by our team after order review.',
    price: 0,
    estimated_delivery: 'Pickup details confirmed after order review',
    free_shipping_threshold: null,
    is_active: true,
    sort_order: 3,
  },
];
