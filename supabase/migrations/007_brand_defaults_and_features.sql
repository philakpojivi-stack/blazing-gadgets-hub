-- ============================================================================
-- 007 — BLAZING GADGETS HUB BRAND DEFAULTS, FEATURED FLAG, PAYMENT TOGGLES
-- ============================================================================
-- Forward-only follow-up to 006. Safe to re-run.
-- ============================================================================

-- 1. Featured products flag for the homepage "Featured products" section.
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS idx_products_featured ON public.products(is_featured) WHERE is_featured = TRUE;

-- 2. Payment method toggles (admin-editable; a gateway is only offered when
--    its toggle is on AND its server credentials exist).
ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS paystack_enabled BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS flutterwave_enabled BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS bank_transfer_enabled BOOLEAN NOT NULL DEFAULT TRUE;

-- 3. Official business contact settings (editable later from admin settings).
UPDATE public.site_settings
SET
  site_name = 'Blazing Gadgets Hub',
  tagline = 'Smart Tech. Better Life.',
  contact_email = 'blazinggadgetshub@gmail.com',
  contact_phone = '07068591426',
  whatsapp_number = '08155226707',
  whatsapp_enquiry_template = 'Hello Blazing Gadgets Hub, I am interested in {product}. Kindly confirm availability, current price and delivery options.',
  currency_code = 'NGN',
  currency_symbol = '₦',
  tax_rate = 0,
  tax_inclusive = TRUE,
  announcement_bar_active = TRUE,
  announcement_bar_text = 'Smart tech for everyday life — nationwide delivery across Nigeria',
  announcement_bar_link = '/products',
  announcement_bar_color = '#5B2E91',
  social_instagram = NULL,
  social_facebook = NULL,
  social_twitter = NULL,
  social_tiktok = NULL,
  social_youtube = NULL,
  business_address = COALESCE(business_address, ''),
  updated_at = NOW();

-- 4. Fix column defaults for fresh installs.
ALTER TABLE public.site_settings ALTER COLUMN site_name SET DEFAULT 'Blazing Gadgets Hub';
ALTER TABLE public.site_settings ALTER COLUMN tagline SET DEFAULT 'Smart Tech. Better Life.';
ALTER TABLE public.site_settings ALTER COLUMN contact_email SET DEFAULT 'blazinggadgetshub@gmail.com';
ALTER TABLE public.site_settings ALTER COLUMN contact_phone SET DEFAULT '07068591426';
ALTER TABLE public.site_settings ALTER COLUMN whatsapp_number SET DEFAULT '08155226707';
ALTER TABLE public.site_settings ALTER COLUMN whatsapp_enquiry_template SET DEFAULT 'Hello Blazing Gadgets Hub, I am interested in {product}. Kindly confirm availability, current price and delivery options.';
ALTER TABLE public.site_settings ALTER COLUMN currency_code SET DEFAULT 'NGN';
ALTER TABLE public.site_settings ALTER COLUMN currency_symbol SET DEFAULT '₦';
ALTER TABLE public.site_settings ALTER COLUMN tax_rate SET DEFAULT 0;
ALTER TABLE public.site_settings ALTER COLUMN tax_inclusive SET DEFAULT TRUE;
ALTER TABLE public.site_settings ALTER COLUMN announcement_bar_text SET DEFAULT 'Smart tech for everyday life — nationwide delivery across Nigeria';
ALTER TABLE public.site_settings ALTER COLUMN announcement_bar_color SET DEFAULT '#5B2E91';
ALTER TABLE public.site_settings ALTER COLUMN business_address SET DEFAULT '';
ALTER TABLE public.site_settings ALTER COLUMN social_instagram DROP DEFAULT;
ALTER TABLE public.site_settings ALTER COLUMN social_facebook DROP DEFAULT;
ALTER TABLE public.site_settings ALTER COLUMN social_twitter DROP DEFAULT;
ALTER TABLE public.site_settings ALTER COLUMN social_tiktok DROP DEFAULT;
ALTER TABLE public.site_settings ALTER COLUMN social_youtube DROP DEFAULT;

-- 5. Ensure the current Nigerian shipping methods are the only active ones.
UPDATE public.shipping_methods SET is_active = FALSE
WHERE name NOT IN ('Lagos Flat Delivery', 'Nationwide Delivery', 'Pickup (Lagos)');

-- 6. Additional storefront indexes.
CREATE INDEX IF NOT EXISTS idx_products_category_status ON public.products(category_id, status);
CREATE INDEX IF NOT EXISTS idx_products_brand ON public.products(brand);
CREATE INDEX IF NOT EXISTS idx_orders_email ON public.orders(email);
CREATE INDEX IF NOT EXISTS idx_orders_created ON public.orders(created_at DESC);
