export type UserRole = 'customer' | 'admin';
export type ProductStatus = 'draft' | 'active';
export type ProductCondition = 'new' | 'used' | 'refurbished';
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';
export type RevenueStatus =
  | 'test'
  | 'in_progress'
  | 'confirmed_revenue'
  | 'returned'
  | 'successful';
export type FulfillmentStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'dispatched'
  | 'shipped' // legacy status retained for old orders
  | 'delivered'
  | 'cancelled'
  | 'returned';
export type CouponType = 'percentage' | 'fixed';
export type AvailabilityStatus = 'in_stock' | 'supplier_available' | 'out_of_stock';
export type PaymentProvider =
  | 'paystack'
  | 'flutterwave'
  | 'bank_transfer'
  | 'pay_on_delivery'
  | 'manual';
export type PaymentRecordStatus = 'pending' | 'paid' | 'failed' | 'abandoned' | 'refunded';
export type ProcurementStatus =
  | 'pending'
  | 'ordered'
  | 'awaiting_delivery'
  | 'received'
  | 'cancelled';

export interface Profile {
  id: string;
  user_id?: string | null;
  email: string;
  full_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  role: UserRole;
  admin_notes?: string | null;
  account_id?: string | null;
  account_role?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SiteSettings {
  id: string;
  site_name: string;
  tagline: string;
  logo_url: string | null;
  logo_inverted_url: string | null;
  favicon_url: string | null;
  contact_email: string;
  contact_phone: string;
  business_address: string;
  currency_code: string;
  currency_symbol: string;
  tax_rate: number;
  tax_inclusive: boolean;
  announcement_bar_active: boolean;
  announcement_bar_text: string;
  announcement_bar_link: string | null;
  announcement_bar_color: string;
  social_instagram: string | null;
  social_facebook: string | null;
  social_twitter: string | null;
  social_tiktok: string | null;
  social_youtube: string | null;
  whatsapp_number?: string | null;
  whatsapp_enquiry_template?: string | null;
  business_hours?: string | null;
  bank_name?: string | null;
  bank_account_name?: string | null;
  bank_account_number?: string | null;
  bank_transfer_instructions?: string | null;
  paystack_enabled?: boolean;
  flutterwave_enabled?: boolean;
  bank_transfer_enabled?: boolean;
  pay_on_delivery_enabled?: boolean;
  pay_on_delivery_note?: string | null;
  updated_at: string;
}

export interface SeoSettings {
  id: string;
  meta_title_template: string;
  default_meta_description: string;
  og_default_image_url: string | null;
  ga_tracking_id: string | null;
  fb_pixel_id: string | null;
  search_console_meta: string | null;
  robots_txt: string;
  updated_at: string;
}

export interface PageSeo {
  id: string;
  page_slug: string;
  meta_title: string | null;
  meta_description: string | null;
  og_image_url: string | null;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image_url: string | null;
  parent_id: string | null;
  sort_order: number;
  created_at: string;
}

export interface ProductImage {
  id: string;
  product_id: string;
  image_url: string;
  sort_order: number;
  alt_text: string | null;
}

export interface ProductOptionValue {
  id: string;
  option_id: string;
  value: string;
  color_hex: string | null;
  sort_order: number;
}

export interface ProductOption {
  id: string;
  product_id: string;
  name: string;
  sort_order: number;
  /** Inactive option groups stay saved in admin but are hidden from shoppers. */
  is_active?: boolean;
  values?: ProductOptionValue[];
}

export interface ProductVariant {
  id: string;
  product_id: string;
  sku: string | null;
  price: number | null;
  /** NULL means the variant shares the product's stock_quantity pool. */
  stock_quantity: number | null;
  option_values: { option_name: string; value: string }[];
  created_at: string;
}

export interface ProductSpecification {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  short_description: string | null;
  category_id: string | null;
  category?: Category | null;
  brand: string | null;
  price: number;
  /** Admin-only cost price loaded separately from product_costs (never public). */
  cost_price?: number | null;
  sale_price: number | null;
  sale_start: string | null;
  sale_end: string | null;
  sku: string | null;
  stock_quantity: number;
  track_inventory: boolean;
  allow_backorders: boolean;
  availability_status: AvailabilityStatus;
  condition?: ProductCondition;
  is_international?: boolean;
  is_featured: boolean;
  use_cases: string[];
  key_features: string[];
  compatibility: string[];
  package_contents: string[];
  warranty_info: string | null;
  delivery_info: string | null;
  supplier_note: string | null;
  status: ProductStatus;
  meta_title: string | null;
  meta_description: string | null;
  og_image_url: string | null;
  video_url?: string | null;
  /** Original marketplace/shop listing URL for imported products (admin only). */
  source_url?: string | null;
  tags: string[];
  specifications: ProductSpecification[];
  total_orders: number;
  created_at: string;
  updated_at: string;
  images?: ProductImage[];
  options?: ProductOption[];
  variants?: ProductVariant[];
  avg_rating?: number;
  review_count?: number;
}

export interface Supplier {
  id: string;
  name: string;
  contact_person: string | null;
  phone: string | null;
  email: string | null;
  whatsapp: string | null;
  location: string | null;
  product_categories: string[];
  supplier_reference: string | null;
  payment_terms: string | null;
  delivery_arrangements: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface SupplierProduct {
  id: string;
  supplier_id: string;
  product_id: string;
  supplier_sku: string | null;
  supplier_cost: number;
  direct_cost: number;
  supplier_availability: AvailabilityStatus;
  supplier_stock_note: string | null;
  procurement_notes: string | null;
  is_preferred: boolean;
  last_checked_at: string | null;
  created_at: string;
  updated_at: string;
  supplier?: Supplier | null;
  product?: Pick<Product, 'id' | 'title' | 'price' | 'sale_price' | 'sale_start' | 'sale_end'> | null;
}

export interface ProcurementRecord {
  id: string;
  procurement_reference: string;
  order_id: string | null;
  order_item_id: string | null;
  product_id: string | null;
  supplier_id: string | null;
  quantity: number;
  procurement_status: ProcurementStatus;
  supplier_cost: number;
  direct_cost: number;
  tracking_number: string | null;
  expected_date: string | null;
  received_at: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  supplier?: Pick<Supplier, 'id' | 'name'> | null;
  product?: Pick<Product, 'id' | 'title'> | null;
  order?: Pick<Order, 'id' | 'order_number'> | null;
}

export interface Payment {
  id: string;
  order_id: string;
  provider: PaymentProvider;
  reference: string;
  gateway_reference: string | null;
  amount: number;
  currency: string;
  status: PaymentRecordStatus;
  payer_name: string | null;
  metadata: Record<string, unknown>;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
  order?: Pick<Order, 'id' | 'order_number' | 'email' | 'total' | 'payment_status'> | null;
}

export interface DeliveryRecord {
  id: string;
  order_id: string;
  status: FulfillmentStatus;
  carrier: string | null;
  tracking_number: string | null;
  estimated_delivery_window: string | null;
  dispatched_at: string | null;
  delivered_at: string | null;
  notes: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminActivityLog {
  id: string;
  admin_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface Address {
  id: string;
  user_id: string;
  full_name: string;
  phone: string;
  address_line1: string;
  address_line2: string | null;
  city: string;
  state: string;
  zip: string;
  country: string;
  is_default: boolean;
  created_at: string;
}

export interface ShippingMethod {
  id: string;
  name: string;
  description: string | null;
  price: number;
  estimated_delivery: string;
  free_shipping_threshold: number | null;
  is_active: boolean;
  sort_order: number;
}

export interface Coupon {
  id: string;
  code: string;
  type: CouponType;
  value: number;
  min_order_amount: number | null;
  usage_limit: number | null;
  per_customer_limit: number | null;
  times_used: number;
  valid_from: string | null;
  valid_to: string | null;
  applicable_products: string[];
  applicable_categories: string[];
  is_active: boolean;
  created_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  variant_id: string | null;
  title: string;
  image_url: string | null;
  variant_info: Record<string, string> | null;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface OrderTimelineEntry {
  id: string;
  order_id: string;
  status: string;
  note: string | null;
  created_by: string | null;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  public_token?: string;
  user_id: string | null;
  email: string;
  shipping_address: {
    full_name: string;
    phone: string;
    address_line1: string;
    address_line2?: string;
    city: string;
    lga?: string;
    state: string;
    zip?: string;
    country: string;
    delivery_instructions?: string;
    alternate_phone?: string;
    landmark?: string;
    preferred_delivery_time?: string;
  };
  billing_address?: Record<string, string> | null;
  shipping_method: string;
  shipping_cost: number;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total: number;
  coupon_code: string | null;
  payment_method?: string;
  payment_status: PaymentStatus;
  fulfillment_status: FulfillmentStatus;
  revenue_status: RevenueStatus;
  payment_provider: PaymentProvider | string | null;
  payment_reference: string | null;
  /** Delivery fee due online before dispatch (outside-Lagos Pay on Delivery). */
  upfront_amount?: number | null;
  /** Total confirmed paid online so far (upfront delivery fee or full total). */
  amount_paid?: number | null;
  /** When the upfront delivery fee was confirmed paid. */
  upfront_paid_at?: string | null;
  tracking_number: string | null;
  tracking_carrier: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  items?: OrderItem[];
  timeline?: OrderTimelineEntry[];
  payments?: Payment[];
  delivery?: DeliveryRecord | DeliveryRecord[] | null;
}

export interface Review {
  id: string;
  product_id: string;
  user_id: string;
  rating: number;
  title: string | null;
  body: string;
  is_verified: boolean;
  created_at: string;
  profile?: {
    full_name: string | null;
    avatar_url: string | null;
  };
}

export interface HeroSlide {
  id: string;
  image_url: string;
  heading: string;
  subheading: string | null;
  cta_text: string;
  cta_link: string;
  eyebrow?: string | null;
  secondary_cta_text?: string | null;
  secondary_cta_link?: string | null;
  image_alt?: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface PromoBanner {
  id: string;
  image_url: string | null;
  title: string;
  subtitle: string | null;
  cta_text: string | null;
  cta_link: string | null;
  start_date: string | null;
  end_date: string | null;
  is_active: boolean;
}

export interface Testimonial {
  id: string;
  author_name: string;
  author_role: string | null;
  quote: string;
  rating: number;
  avatar_url: string | null;
  is_active: boolean;
}

export interface SocialPost {
  id: string;
  image_url: string;
  caption: string | null;
  link_url: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface MediaItem {
  id: string;
  url: string;
  filename: string;
  size: number | null;
  mime_type: string | null;
  uploaded_by: string | null;
  created_at: string;
}

export interface CartItem {
  id: string; // composite: productId + variantId
  productId: string;
  variantId?: string | null;
  slug: string;
  title: string;
  image: string;
  price: number;
  originalPrice?: number | null;
  quantity: number;
  maxStock: number;
  variantLabel?: string;
  variantInfo?: Record<string, string>;
  /** Product category metadata used for delivery pricing. */
  categorySlug?: string | null;
  categoryName?: string | null;
}
