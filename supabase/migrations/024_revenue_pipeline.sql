-- Unified revenue pipeline for orders, payments and the admin dashboard.
--
-- Every order carries one revenue category:
--   test               -> excluded from revenue (test / prospect submission)
--   in_progress        -> pending revenue (sale still being worked)
--   confirmed_revenue  -> actual revenue (payment confirmed)
--   returned           -> moved back to pending revenue after a return/refund/cancellation
--   successful         -> actual revenue (closed successful sale)
--
-- Totals: pending revenue = in_progress + returned; actual revenue =
-- confirmed_revenue + successful. Payment confirmation and fulfilment actions
-- update this category automatically so dashboard, orders and payments stay linked.

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS revenue_status TEXT;

-- Backfill existing orders once. Any order already classified is left untouched.
UPDATE public.orders
SET revenue_status = CASE
  WHEN fulfillment_status::TEXT IN ('returned', 'cancelled')
    OR payment_status::TEXT = 'refunded' THEN 'returned'
  WHEN payment_status::TEXT = 'paid'
    AND fulfillment_status::TEXT = 'delivered' THEN 'successful'
  WHEN payment_status::TEXT = 'paid' THEN 'confirmed_revenue'
  ELSE 'in_progress'
END
WHERE revenue_status IS NULL;

ALTER TABLE public.orders
  ALTER COLUMN revenue_status SET DEFAULT 'in_progress';

UPDATE public.orders
SET revenue_status = 'in_progress'
WHERE revenue_status IS NULL;

ALTER TABLE public.orders
  ALTER COLUMN revenue_status SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'orders_revenue_status_check'
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_revenue_status_check
      CHECK (revenue_status IN ('test', 'in_progress', 'confirmed_revenue', 'returned', 'successful'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_orders_revenue_status
  ON public.orders(revenue_status);

-- Payment finalisation now also classifies the order as actual revenue
-- (confirmed_revenue), unless it was already marked successful.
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
      WHERE id = v_item.variant_id
        AND stock_quantity IS NOT NULL;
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
    revenue_status = CASE
      WHEN revenue_status = 'successful' THEN 'successful'
      ELSE 'confirmed_revenue'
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

-- Fulfilment changes keep revenue in sync:
--   returned / cancelled -> revenue returns to pending (returned)
--   delivered + paid     -> revenue becomes successful (actual)
-- Test orders stay test so they never leak into revenue totals.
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
        WHERE id = v_item.variant_id
          AND stock_quantity IS NOT NULL;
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
    revenue_status = CASE
      WHEN revenue_status = 'test' THEN 'test'
      WHEN p_status IN ('returned', 'cancelled') THEN 'returned'
      WHEN p_status = 'delivered' AND v_order.payment_status = 'paid' THEN 'successful'
      ELSE revenue_status
    END,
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
