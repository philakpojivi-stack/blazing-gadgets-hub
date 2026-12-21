-- ============================================================================
-- 005 — BLAZING GADGETS HUB REBUILD
-- ============================================================================
-- Target: Account Project (`ohylryrmyvzcevtthwsn`).
--
-- Adds:
--   * Product content fields for practical buying decisions
--   * Supplier, supplier cost, procurement, payment, delivery, and audit tables
--   * Naira / Nigerian storefront defaults
--   * The six primary gadget categories and their subcategories
--   * Server-only functions for verified payments and fulfillment updates
--   * Hardened RLS (no public order inserts, customer-only payment rows)
--
-- This migration is idempotent and safe to re-run.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. ENUM EXTENSIONS
-- ----------------------------------------------------------------------------
ALTER TYPE public.fulfillment_status ADD VALUE IF NOT EXISTS 'confirmed';
ALTER TYPE public.fulfillment_status ADD VALUE IF NOT EXISTS 'dispatched';
ALTER TYPE public.fulfillment_status ADD VALUE IF NOT EXISTS 'returned';

-- ----------------------------------------------------------------------------
-- 2. SITE SETTINGS — NIGERIAN STORE DEFAULTS + WHATSAPP + BANK TRANSFER INFO
-- ----------------------------------------------------------------------------
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS whatsapp_number TEXT;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS whatsapp_enquiry_template TEXT
  NOT NULL DEFAULT 'Hello Blazing Gadgets Hub, I am interested in {product}. Kindly confirm availability, current price and delivery options.';
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS business_hours TEXT;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS bank_name TEXT;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS bank_account_name TEXT;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS bank_account_number TEXT;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS bank_transfer_instructions TEXT;

-- ----------------------------------------------------------------------------
-- 3. HERO SLIDES — SECONDARY CTA + EYEBROW
-- ----------------------------------------------------------------------------
ALTER TABLE public.hero_slides ADD COLUMN IF NOT EXISTS eyebrow TEXT;
ALTER TABLE public.hero_slides ADD COLUMN IF NOT EXISTS secondary_cta_text TEXT DEFAULT 'Explore Categories';
ALTER TABLE public.hero_slides ADD COLUMN IF NOT EXISTS secondary_cta_link TEXT DEFAULT '/products';
ALTER TABLE public.hero_slides ADD COLUMN IF NOT EXISTS image_alt TEXT;

-- ----------------------------------------------------------------------------
-- 4. PRODUCTS — DECISION-MAKING CONTENT + AVAILABILITY MODEL
-- ----------------------------------------------------------------------------
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS brand TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS availability_status TEXT NOT NULL DEFAULT 'in_stock';
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS use_cases JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS key_features JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS compatibility JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS package_contents JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS warranty_info TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS delivery_info TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS supplier_note TEXT;

DO $$ BEGIN
  ALTER TABLE public.products
    ADD CONSTRAINT products_availability_status_check
    CHECK (availability_status IN ('in_stock', 'supplier_available', 'out_of_stock'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS idx_products_brand ON public.products(brand);
CREATE INDEX IF NOT EXISTS idx_products_availability ON public.products(availability_status);

-- ----------------------------------------------------------------------------
-- 5. ORDERS — PAYMENT PROVIDER FIELDS
-- ----------------------------------------------------------------------------
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_provider TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_reference TEXT;
CREATE INDEX IF NOT EXISTS idx_orders_payment_ref ON public.orders(payment_reference);
CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON public.orders(payment_status);

-- ----------------------------------------------------------------------------
-- 6. SUPPLIERS, SUPPLIER COSTS, PROCUREMENT (ADMIN-ONLY / PRIVATE COSTS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.suppliers (
  id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
  name TEXT NOT NULL,
  contact_person TEXT,
  phone TEXT,
  email TEXT,
  whatsapp TEXT,
  location TEXT,
  product_categories TEXT[] NOT NULL DEFAULT '{}',
  supplier_reference TEXT,
  payment_terms TEXT,
  delivery_arrangements TEXT,
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS update_suppliers_updated_at ON public.suppliers;
CREATE TRIGGER update_suppliers_updated_at
  BEFORE UPDATE ON public.suppliers
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_suppliers_name ON public.suppliers(name);

CREATE TABLE IF NOT EXISTS public.supplier_products (
  id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
  supplier_id UUID NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  supplier_sku TEXT,
  supplier_cost NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (supplier_cost >= 0),
  direct_cost NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (direct_cost >= 0),
  supplier_availability TEXT NOT NULL DEFAULT 'supplier_available'
    CHECK (supplier_availability IN ('in_stock', 'supplier_available', 'out_of_stock')),
  supplier_stock_note TEXT,
  procurement_notes TEXT,
  is_preferred BOOLEAN NOT NULL DEFAULT FALSE,
  last_checked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (supplier_id, product_id)
);

DROP TRIGGER IF EXISTS update_supplier_products_updated_at ON public.supplier_products;
CREATE TRIGGER update_supplier_products_updated_at
  BEFORE UPDATE ON public.supplier_products
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_supplier_products_product ON public.supplier_products(product_id);
CREATE INDEX IF NOT EXISTS idx_supplier_products_supplier ON public.supplier_products(supplier_id);

CREATE SEQUENCE IF NOT EXISTS public.procurement_number_seq START 1001;

CREATE TABLE IF NOT EXISTS public.procurement_records (
  id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
  procurement_reference TEXT NOT NULL UNIQUE
    DEFAULT ('PROC-' || nextval('public.procurement_number_seq')::TEXT),
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  order_item_id UUID REFERENCES public.order_items(id) ON DELETE SET NULL,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  procurement_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (procurement_status IN ('pending', 'ordered', 'awaiting_delivery', 'received', 'cancelled')),
  supplier_cost NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (supplier_cost >= 0),
  direct_cost NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (direct_cost >= 0),
  tracking_number TEXT,
  expected_date DATE,
  received_at TIMESTAMPTZ,
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS update_procurement_records_updated_at ON public.procurement_records;
CREATE TRIGGER update_procurement_records_updated_at
  BEFORE UPDATE ON public.procurement_records
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_procurement_order ON public.procurement_records(order_id);
CREATE INDEX IF NOT EXISTS idx_procurement_supplier ON public.procurement_records(supplier_id);
CREATE INDEX IF NOT EXISTS idx_procurement_status ON public.procurement_records(procurement_status);

-- ----------------------------------------------------------------------------
-- 7. PAYMENTS, WEBHOOK EVENTS, DELIVERY RECORDS, ADMIN AUDIT LOG
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('paystack', 'flutterwave', 'bank_transfer', 'manual')),
  reference TEXT NOT NULL UNIQUE,
  gateway_reference TEXT,
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'NGN',
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'paid', 'failed', 'abandoned', 'refunded')),
  payer_name TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS update_payments_updated_at ON public.payments;
CREATE TRIGGER update_payments_updated_at
  BEFORE UPDATE ON public.payments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_payments_order ON public.payments(order_id);
CREATE INDEX IF NOT EXISTS idx_payments_gateway_ref ON public.payments(provider, gateway_reference);

CREATE TABLE IF NOT EXISTS public.webhook_events (
  id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
  provider TEXT NOT NULL,
  event_id TEXT NOT NULL,
  event_type TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (provider, event_id)
);

CREATE TABLE IF NOT EXISTS public.delivery_records (
  id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
  order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'confirmed', 'processing', 'dispatched', 'delivered', 'cancelled', 'returned')),
  carrier TEXT,
  tracking_number TEXT,
  estimated_delivery_window TEXT,
  dispatched_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  notes TEXT,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS update_delivery_records_updated_at ON public.delivery_records;
CREATE TRIGGER update_delivery_records_updated_at
  BEFORE UPDATE ON public.delivery_records
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.admin_activity_logs (
  id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
  admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_activity_created ON public.admin_activity_logs(created_at DESC);

-- ----------------------------------------------------------------------------
-- 8. RLS FOR NEW / HARDENED TABLES
-- ----------------------------------------------------------------------------
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.procurement_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_activity_logs ENABLE ROW LEVEL SECURITY;

-- Admin-only private tables
REVOKE ALL ON TABLE public.suppliers FROM anon;
REVOKE ALL ON TABLE public.supplier_products FROM anon;
REVOKE ALL ON TABLE public.procurement_records FROM anon;
REVOKE ALL ON TABLE public.admin_activity_logs FROM anon;
REVOKE ALL ON TABLE public.webhook_events FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.suppliers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.supplier_products TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.procurement_records TO authenticated;
GRANT SELECT ON TABLE public.admin_activity_logs TO authenticated;
GRANT ALL ON TABLE public.suppliers, public.supplier_products, public.procurement_records,
  public.payments, public.webhook_events, public.delivery_records, public.admin_activity_logs
  TO service_role;

DROP POLICY IF EXISTS "Admin manage suppliers" ON public.suppliers;
CREATE POLICY "Admin manage suppliers" ON public.suppliers
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin manage supplier products" ON public.supplier_products;
CREATE POLICY "Admin manage supplier products" ON public.supplier_products
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin manage procurement" ON public.procurement_records;
CREATE POLICY "Admin manage procurement" ON public.procurement_records
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin read activity logs" ON public.admin_activity_logs;
CREATE POLICY "Admin read activity logs" ON public.admin_activity_logs
  FOR SELECT TO authenticated USING (public.is_admin());

-- Payments: customers can read payments tied to their own orders; admins read all.
-- Writes happen only through server routes using the service role key.
REVOKE ALL ON TABLE public.payments FROM anon;
GRANT SELECT ON TABLE public.payments TO authenticated;
DROP POLICY IF EXISTS "Customers and admins read payments" ON public.payments;
CREATE POLICY "Customers and admins read payments" ON public.payments
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = payments.order_id AND o.user_id = auth.uid()
    )
  );

-- Delivery records: customers read their own order delivery record; admins manage.
REVOKE ALL ON TABLE public.delivery_records FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.delivery_records TO authenticated;
DROP POLICY IF EXISTS "Customers and admins read delivery" ON public.delivery_records;
CREATE POLICY "Customers and admins read delivery" ON public.delivery_records
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = delivery_records.order_id AND o.user_id = auth.uid()
    )
  );
DROP POLICY IF EXISTS "Admin manage delivery" ON public.delivery_records;
CREATE POLICY "Admin manage delivery" ON public.delivery_records
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Orders: no client inserts. Checkout runs server-side with the service role.
DROP POLICY IF EXISTS "Authenticated or guest insert orders" ON public.orders;
DROP POLICY IF EXISTS "Insert order items" ON public.order_items;
-- Order timeline: customers read own; only admins/service role write.
DROP POLICY IF EXISTS "Admin write order timeline" ON public.order_timeline;
CREATE POLICY "Admin write order timeline" ON public.order_timeline
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Reviews: customers may submit only unverified reviews; purchase verification is admin/server only.
DROP POLICY IF EXISTS "Users insert own reviews" ON public.reviews;
CREATE POLICY "Users insert own unverified reviews" ON public.reviews
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND is_verified = FALSE);
DROP POLICY IF EXISTS "Users update own reviews" ON public.reviews;
CREATE POLICY "Users update own unverified reviews" ON public.reviews
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND is_verified = FALSE);
DROP POLICY IF EXISTS "Admin manage reviews" ON public.reviews;
CREATE POLICY "Admin manage reviews" ON public.reviews
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- 9. STOP AUTOMATIC STOCK DECREMENT ON ORDER ITEM INSERT
-- ----------------------------------------------------------------------------
-- Previously every inserted order_item (even unpaid/abandoned ones) reduced stock
-- and incremented total_orders. Inventory now moves only when payment is verified
-- via public.mark_order_paid(), and is restored once if an order is cancelled/returned.
DROP TRIGGER IF EXISTS on_order_item_insert ON public.order_items;
DROP FUNCTION IF EXISTS public.handle_order_item_insert();

-- ----------------------------------------------------------------------------
-- 10. SERVER-ONLY PAYMENT + FULFILLMENT FUNCTIONS (IDEMPOTENT, ATOMIC)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.mark_order_paid(
  p_order_id UUID,
  p_provider TEXT,
  p_reference TEXT,
  p_gateway_reference TEXT DEFAULT NULL,
  p_amount NUMERIC DEFAULT NULL,
  p_currency TEXT DEFAULT 'NGN',
  p_payer_name TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'::jsonb,
  p_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_item RECORD;
  v_now TIMESTAMPTZ := NOW();
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND';
  END IF;

  IF p_amount IS NOT NULL AND ROUND(p_amount, 2) < ROUND(v_order.total, 2) THEN
    RAISE EXCEPTION 'PAYMENT_AMOUNT_MISMATCH: expected %, received %', v_order.total, p_amount;
  END IF;

  INSERT INTO public.payments (
    order_id, provider, reference, gateway_reference, amount, currency,
    status, payer_name, metadata, verified_at
  )
  VALUES (
    p_order_id, p_provider, p_reference, p_gateway_reference,
    COALESCE(p_amount, v_order.total), COALESCE(p_currency, 'NGN'),
    'paid', p_payer_name, COALESCE(p_metadata, '{}'::jsonb), v_now
  )
  ON CONFLICT (reference) DO UPDATE SET
    gateway_reference = COALESCE(EXCLUDED.gateway_reference, public.payments.gateway_reference),
    amount = EXCLUDED.amount,
    currency = EXCLUDED.currency,
    status = 'paid',
    payer_name = COALESCE(EXCLUDED.payer_name, public.payments.payer_name),
    metadata = public.payments.metadata || EXCLUDED.metadata,
    verified_at = COALESCE(public.payments.verified_at, v_now),
    updated_at = v_now;

  IF v_order.payment_status = 'paid' THEN
    RETURN jsonb_build_object(
      'status', 'already_paid',
      'order_id', p_order_id,
      'order_number', v_order.order_number,
      'payment_reference', p_reference
    );
  END IF;

  -- Atomic inventory movement (only once, under the order row lock).
  FOR v_item IN
    SELECT * FROM public.order_items WHERE order_id = p_order_id
  LOOP
    IF v_item.variant_id IS NOT NULL THEN
      UPDATE public.product_variants
      SET stock_quantity = GREATEST(0, stock_quantity - v_item.quantity)
      WHERE id = v_item.variant_id;
    END IF;

    IF v_item.product_id IS NOT NULL THEN
      UPDATE public.products
      SET
        stock_quantity = CASE
          WHEN track_inventory THEN GREATEST(0, stock_quantity - v_item.quantity)
          ELSE stock_quantity
        END,
        total_orders = total_orders + v_item.quantity
      WHERE id = v_item.product_id;
    END IF;
  END LOOP;

  UPDATE public.orders
  SET
    payment_status = 'paid',
    fulfillment_status = CASE
      WHEN fulfillment_status = 'pending' THEN 'confirmed'::public.fulfillment_status
      ELSE fulfillment_status
    END,
    payment_provider = p_provider,
    payment_reference = p_reference,
    updated_at = v_now
  WHERE id = p_order_id;

  INSERT INTO public.delivery_records (order_id, status, updated_by)
  VALUES (p_order_id, 'confirmed', NULL)
  ON CONFLICT (order_id) DO NOTHING;

  INSERT INTO public.order_timeline (order_id, status, note, created_by)
  VALUES (
    p_order_id,
    'payment_verified',
    COALESCE(p_note, 'Payment verified via ' || p_provider || ' (' || p_reference || ')'),
    NULL
  );

  RETURN jsonb_build_object(
    'status', 'paid',
    'order_id', p_order_id,
    'order_number', v_order.order_number,
    'payment_reference', p_reference
  );
END;
$$;

REVOKE ALL ON FUNCTION public.mark_order_paid(UUID, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, JSONB, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_order_paid(UUID, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, JSONB, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.set_order_fulfillment(
  p_order_id UUID,
  p_status TEXT,
  p_admin UUID DEFAULT NULL,
  p_note TEXT DEFAULT NULL,
  p_carrier TEXT DEFAULT NULL,
  p_tracking TEXT DEFAULT NULL,
  p_estimated_window TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_item RECORD;
  v_now TIMESTAMPTZ := NOW();
BEGIN
  IF p_status NOT IN ('pending', 'confirmed', 'processing', 'dispatched', 'delivered', 'cancelled', 'returned') THEN
    RAISE EXCEPTION 'INVALID_FULFILLMENT_STATUS';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND';
  END IF;

  IF v_order.fulfillment_status::TEXT = p_status THEN
    RETURN jsonb_build_object('status', 'unchanged', 'fulfillment_status', p_status);
  END IF;

  -- Restore stock once if a paid order is cancelled or returned.
  IF p_status IN ('cancelled', 'returned')
     AND v_order.fulfillment_status::TEXT NOT IN ('cancelled', 'returned')
     AND v_order.payment_status = 'paid' THEN
    FOR v_item IN SELECT * FROM public.order_items WHERE order_id = p_order_id LOOP
      IF v_item.variant_id IS NOT NULL THEN
        UPDATE public.product_variants
        SET stock_quantity = stock_quantity + v_item.quantity
        WHERE id = v_item.variant_id;
      END IF;
      IF v_item.product_id IS NOT NULL THEN
        UPDATE public.products
        SET
          stock_quantity = CASE WHEN track_inventory THEN stock_quantity + v_item.quantity ELSE stock_quantity END,
          total_orders = GREATEST(0, total_orders - v_item.quantity)
        WHERE id = v_item.product_id;
      END IF;
    END LOOP;
  END IF;

  UPDATE public.orders
  SET
    fulfillment_status = p_status::public.fulfillment_status,
    tracking_carrier = COALESCE(NULLIF(p_carrier, ''), tracking_carrier),
    tracking_number = COALESCE(NULLIF(p_tracking, ''), tracking_number),
    updated_at = v_now
  WHERE id = p_order_id;

  INSERT INTO public.delivery_records (
    order_id, status, carrier, tracking_number, estimated_delivery_window, notes,
    dispatched_at, delivered_at, updated_by
  )
  VALUES (
    p_order_id, p_status, NULLIF(p_carrier, ''), NULLIF(p_tracking, ''), NULLIF(p_estimated_window, ''), p_note,
    CASE WHEN p_status = 'dispatched' THEN v_now ELSE NULL END,
    CASE WHEN p_status = 'delivered' THEN v_now ELSE NULL END,
    p_admin
  )
  ON CONFLICT (order_id) DO UPDATE SET
    status = EXCLUDED.status,
    carrier = COALESCE(EXCLUDED.carrier, public.delivery_records.carrier),
    tracking_number = COALESCE(EXCLUDED.tracking_number, public.delivery_records.tracking_number),
    estimated_delivery_window = COALESCE(EXCLUDED.estimated_delivery_window, public.delivery_records.estimated_delivery_window),
    notes = COALESCE(EXCLUDED.notes, public.delivery_records.notes),
    dispatched_at = CASE WHEN p_status = 'dispatched' THEN COALESCE(public.delivery_records.dispatched_at, v_now) ELSE public.delivery_records.dispatched_at END,
    delivered_at = CASE WHEN p_status = 'delivered' THEN COALESCE(public.delivery_records.delivered_at, v_now) ELSE public.delivery_records.delivered_at END,
    updated_by = p_admin,
    updated_at = v_now;

  INSERT INTO public.order_timeline (order_id, status, note, created_by)
  VALUES (p_order_id, p_status, COALESCE(p_note, 'Order status updated to ' || p_status), p_admin);

  IF p_admin IS NOT NULL THEN
    INSERT INTO public.admin_activity_logs (admin_id, action, entity_type, entity_id, details)
    VALUES (
      p_admin,
      'order.status_updated',
      'order',
      p_order_id::TEXT,
      jsonb_build_object(
        'from', v_order.fulfillment_status::TEXT,
        'to', p_status,
        'carrier', p_carrier,
        'tracking', p_tracking
      )
    );
  END IF;

  RETURN jsonb_build_object(
    'status', 'updated',
    'fulfillment_status', p_status,
    'order_number', v_order.order_number
  );
END;
$$;

REVOKE ALL ON FUNCTION public.set_order_fulfillment(UUID, TEXT, UUID, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_order_fulfillment(UUID, TEXT, UUID, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- ----------------------------------------------------------------------------
-- 11. BLAZING GADGETS HUB — BRAND SETTINGS + CATEGORY STRUCTURE
-- ----------------------------------------------------------------------------
UPDATE public.site_settings
SET
  site_name = 'Blazing Gadgets Hub',
  tagline = 'Smart Tech. Better Life.',
  contact_email = 'blazinggadgetshub@gmail.com',
  contact_phone = '',
  business_address = '',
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
  whatsapp_number = NULL,
  business_hours = NULL,
  bank_name = NULL,
  bank_account_name = NULL,
  bank_account_number = NULL,
  bank_transfer_instructions = NULL
WHERE site_name = 'ATELIER';

UPDATE public.seo_settings
SET default_meta_description = 'Shop laptops, smartphones, power solutions, audio, smart gadgets, storage and networking at Blazing Gadgets Hub. Clear prices in Naira and nationwide delivery across Nigeria.'
WHERE default_meta_description LIKE '%thoughtfully crafted apparel%';

-- Replace the old USD sample shipping rows with editable Nigerian launch rates.
DELETE FROM public.shipping_methods
WHERE name IN ('Standard Shipping', 'Express Courier')
  AND NOT EXISTS (SELECT 1 FROM public.orders o WHERE o.shipping_method = public.shipping_methods.name);

INSERT INTO public.shipping_methods (name, description, price, estimated_delivery, free_shipping_threshold, is_active, sort_order)
SELECT 'Lagos Flat Delivery', 'Flat delivery rate within Lagos. Final delivery cost may be confirmed for special locations.', 4000, 'Timeline confirmed after order review', 250000, TRUE, 0
WHERE NOT EXISTS (SELECT 1 FROM public.shipping_methods WHERE name = 'Lagos Flat Delivery');

INSERT INTO public.shipping_methods (name, description, price, estimated_delivery, free_shipping_threshold, is_active, sort_order)
SELECT 'Nationwide Delivery', 'Flat delivery rate to other states across Nigeria. Final delivery cost may be confirmed for special locations.', 6000, 'Timeline confirmed after order review', 350000, TRUE, 1
WHERE NOT EXISTS (SELECT 1 FROM public.shipping_methods WHERE name = 'Nationwide Delivery');

INSERT INTO public.shipping_methods (name, description, price, estimated_delivery, free_shipping_threshold, is_active, sort_order)
SELECT 'Pickup (Lagos)', 'Pickup arrangement confirmed by our team after order review.', 0, 'Pickup details confirmed after order review', NULL, TRUE, 2
WHERE NOT EXISTS (SELECT 1 FROM public.shipping_methods WHERE name = 'Pickup (Lagos)');

-- Six primary category groups. safe if categories already exist because of ON CONFLICT.
INSERT INTO public.categories (name, slug, description, sort_order) VALUES
  ('Laptops and Computers', 'laptops-and-computers', 'Laptops, monitors and computer accessories for study, work and business.', 0),
  ('Smartphones and Mobile Devices', 'smartphones-and-mobile-devices', 'Smartphones, tablets and mobile accessories for everyday connection.', 1),
  ('Power and Energy Solutions', 'power-and-energy-solutions', 'Power banks, chargers, solar and backup power options for Nigerian homes and workplaces.', 2),
  ('Audio and Entertainment', 'audio-and-entertainment', 'Speakers, headphones, TVs and entertainment accessories.', 3),
  ('Smart Gadgets and Accessories', 'smart-gadgets-and-accessories', 'Smart home devices, wearables and useful everyday tech accessories.', 4),
  ('Storage and Networking', 'storage-and-networking', 'Storage drives, memory cards, routers and networking accessories.', 5)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.categories (name, slug, description, parent_id, sort_order)
SELECT v.name, v.slug, v.description, p.id, v.sort_order
FROM (VALUES
  ('Laptops', 'laptops', 'Laptops for students, professionals, remote work and small businesses.', 'laptops-and-computers', 0),
  ('Desktops and Monitors', 'desktops-and-monitors', 'Desktop computers, monitors and workspace displays.', 'laptops-and-computers', 1),
  ('Computer Accessories', 'computer-accessories', 'Keyboards, mice, stands, cables and other computer accessories.', 'laptops-and-computers', 2),
  ('Smartphones', 'smartphones', 'Smartphones for everyday communication, work and entertainment.', 'smartphones-and-mobile-devices', 0),
  ('Tablets', 'tablets', 'Tablets for study, reading, work and entertainment.', 'smartphones-and-mobile-devices', 1),
  ('Phone Accessories', 'phone-accessories', 'Cases, screen protectors, chargers and mobile accessories.', 'smartphones-and-mobile-devices', 2),
  ('Smartwatches and Wearables', 'smartwatches-and-wearables', 'Smartwatches and wearable devices.', 'smartphones-and-mobile-devices', 3),
  ('Power Banks and Chargers', 'power-banks-and-chargers', 'Portable power banks, wall chargers and charging accessories.', 'power-and-energy-solutions', 0),
  ('Solar and Inverters', 'solar-and-inverters', 'Solar panels, inverters and related energy solutions.', 'power-and-energy-solutions', 1),
  ('Generators and Backup Power', 'generators-and-backup-power', 'Generators, batteries and backup power equipment.', 'power-and-energy-solutions', 2),
  ('Stabilizers and UPS', 'stabilizers-and-ups', 'Voltage stabilizers, surge protection and UPS units.', 'power-and-energy-solutions', 3),
  ('Speakers', 'speakers', 'Portable, home and party speakers.', 'audio-and-entertainment', 0),
  ('Headphones and Earbuds', 'headphones-and-earbuds', 'Wired and wireless headphones and earbuds.', 'audio-and-entertainment', 1),
  ('TVs and Home Theatre', 'tvs-and-home-theatre', 'Televisions, soundbars and home theatre equipment.', 'audio-and-entertainment', 2),
  ('Gaming and Streaming', 'gaming-and-streaming', 'Gaming consoles, controllers, streaming gear and accessories.', 'audio-and-entertainment', 3),
  ('Smart Home', 'smart-home', 'Smart lighting, plugs, cameras and connected home devices.', 'smart-gadgets-and-accessories', 0),
  ('Everyday Gadgets', 'everyday-gadgets', 'Practical gadgets for daily life, travel and work.', 'smart-gadgets-and-accessories', 1),
  ('Cables and Adapters', 'cables-and-adapters', 'Charging cables, adapters, hubs and connectors.', 'smart-gadgets-and-accessories', 2),
  ('Storage Drives', 'storage-drives', 'External drives, internal drives and SSDs.', 'storage-and-networking', 0),
  ('Memory Cards and Flash', 'memory-cards-and-flash', 'Memory cards and USB flash drives.', 'storage-and-networking', 1),
  ('Routers and Networking', 'routers-and-networking', 'Routers, modems, network switches and range extenders.', 'storage-and-networking', 2),
  ('Hubs and Docking', 'hubs-and-docking', 'USB hubs, docking stations and network accessories.', 'storage-and-networking', 3)
) AS v(name, slug, description, parent_slug, sort_order)
JOIN public.categories p ON p.slug = v.parent_slug
ON CONFLICT (slug) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 12. DOCUMENTATION COMMENTS
-- ----------------------------------------------------------------------------
COMMENT ON COLUMN public.products.availability_status IS
  'in_stock = stocked locally; supplier_available = confirmed with supplier before dispatch; out_of_stock = unavailable.';
COMMENT ON TABLE public.supplier_products IS
  'Private supplier costing and sourcing data. Admin-only via RLS; never exposed to storefront.';
COMMENT ON TABLE public.payments IS
  'Server-managed payment attempts. Customers may read payments for their own orders; writes require service role.';
COMMENT ON FUNCTION public.mark_order_paid IS
  'Idempotently verifies payment, updates inventory and total_orders, and logs an order timeline entry. Service role only.';
