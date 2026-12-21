-- ============================================================================
-- 006 — HARDENING + ORDER LOOKUP TOKEN + NEWSLETTER CONSENT
-- ============================================================================
-- Target: Account Project (`ohylryrmyvzcevtthwsn`).
-- Forward-only follow-up to 005. Safe to re-run.
-- ============================================================================

-- 1. Public lookup token for guest order confirmation (prevents guessing order numbers).
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS public_token UUID NOT NULL DEFAULT extensions.uuid_generate_v4();

CREATE INDEX IF NOT EXISTS idx_orders_public_token ON public.orders(public_token);

-- 2. Newsletter consent metadata.
ALTER TABLE public.subscribers
  ADD COLUMN IF NOT EXISTS consent BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.subscribers
  ADD COLUMN IF NOT EXISTS consent_at TIMESTAMPTZ;
ALTER TABLE public.subscribers
  ADD COLUMN IF NOT EXISTS source TEXT;

-- 3. Retire USD-era shipping rows (kept for the historical order that references the name).
UPDATE public.shipping_methods
SET is_active = FALSE
WHERE name IN ('Standard Shipping', 'Express Courier');

-- 4. Coupons are no longer readable directly from the storefront.
-- Validation and final coupon application happen server-side with the service role.
DROP POLICY IF EXISTS "Public read active coupons" ON public.coupons;
DROP POLICY IF EXISTS "Admin read coupons" ON public.coupons;
CREATE POLICY "Admin read coupons" ON public.coupons
  FOR SELECT TO authenticated
  USING (public.is_admin());
REVOKE SELECT ON public.coupons FROM anon;
GRANT SELECT ON public.coupons TO authenticated;

-- 5. Newsletter and contact form writes go through server routes only
-- (rate-limited, validated, service role). Direct anon inserts are removed.
DROP POLICY IF EXISTS "Anyone can subscribe" ON public.subscribers;
DROP POLICY IF EXISTS "Anyone can send contact message" ON public.contact_messages;
REVOKE INSERT ON public.subscribers FROM anon;
REVOKE INSERT ON public.contact_messages FROM anon;

-- 6. Make sure anon has no access to private tables added in 005.
REVOKE ALL ON TABLE public.suppliers FROM anon;
REVOKE ALL ON TABLE public.supplier_products FROM anon;
REVOKE ALL ON TABLE public.procurement_records FROM anon;
REVOKE ALL ON TABLE public.payments FROM anon;
REVOKE ALL ON TABLE public.webhook_events FROM anon, authenticated;
REVOKE ALL ON TABLE public.delivery_records FROM anon;
REVOKE ALL ON TABLE public.admin_activity_logs FROM anon;

-- 7. Allow authenticated admins to insert activity logs from server calls only;
-- server routes use the service role, so no direct grants are needed for anon.
GRANT SELECT ON TABLE public.admin_activity_logs TO authenticated;

-- 8. Payment/admin helper: record a failed/rejected payment attempt.
CREATE OR REPLACE FUNCTION public.mark_payment_failed(
  p_payment_id UUID,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_payment public.payments%ROWTYPE;
BEGIN
  SELECT * INTO v_payment FROM public.payments WHERE id = p_payment_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PAYMENT_NOT_FOUND';
  END IF;

  UPDATE public.payments
  SET
    status = 'failed',
    metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
      'failure_reason', COALESCE(p_reason, 'Payment could not be verified'),
      'failed_at', NOW()
    ),
    updated_at = NOW()
  WHERE id = p_payment_id;

  RETURN jsonb_build_object('status', 'failed', 'payment_id', p_payment_id, 'order_id', v_payment.order_id);
END;
$$;

REVOKE ALL ON FUNCTION public.mark_payment_failed(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_payment_failed(UUID, TEXT) TO service_role;

-- 9. Helpful indexes for storefront queries.
CREATE INDEX IF NOT EXISTS idx_products_status_created ON public.products(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_products_price ON public.products(price);
CREATE INDEX IF NOT EXISTS idx_products_total_orders ON public.products(total_orders DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_product_created ON public.reviews(product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_product_images_product_sort ON public.product_images(product_id, sort_order);
