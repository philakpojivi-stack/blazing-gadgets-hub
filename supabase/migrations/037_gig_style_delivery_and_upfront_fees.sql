-- 037: GIG-style per-state delivery pricing, outside-Lagos upfront delivery
-- fees for Pay on Delivery, and QA remnant cleanup.
--
-- 1. Every one of the 36 states and the FCT owns a door-delivery route priced
--    from Lagos road distance + parcel weight:
--      fee = base fee (first 1 kg) + (billable kg - 1) * extra-per-kg rate
--    Borno (Maiduguri) is a distinct route and is never merged with another state.
-- 2. Orders outside Lagos paid by Pay on Delivery must pay the delivery fee
--    online by card before dispatch; the balance is paid on delivery. The order
--    stays payment_status = 'pending' until the balance is settled.
-- 3. Removes QA test remnants (verification meta, test bank details, QATEST10).
--
-- Safe to run more than once.

-- ---------------------------------------------------------------------------
-- Orders: upfront delivery fee + amount paid tracking
-- ---------------------------------------------------------------------------
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS upfront_amount NUMERIC(12,2) NOT NULL DEFAULT 0;
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS amount_paid NUMERIC(12,2) NOT NULL DEFAULT 0;
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS upfront_paid_at TIMESTAMPTZ;

UPDATE public.orders
SET amount_paid = total
WHERE payment_status = 'paid'
  AND COALESCE(amount_paid, 0) = 0;

-- ---------------------------------------------------------------------------
-- mark_order_paid: final settlement (supports an upfront fee already collected)
--
-- p_amount is the amount collected by THIS settlement. For a normal order it
-- equals the order total. For an outside-Lagos Pay on Delivery order whose
-- delivery fee was already paid online, it is the remaining balance. The
-- cumulative confirmed amount must cover the order total.
-- ---------------------------------------------------------------------------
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
  v_already NUMERIC(12,2) := 0;
  v_payment NUMERIC(12,2);
  v_total_paid NUMERIC(12,2);
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND';
  END IF;

  v_already := COALESCE(v_order.amount_paid, 0);
  v_payment := COALESCE(p_amount, GREATEST(v_order.total - v_already, 0));
  IF ROUND(v_payment, 2) < 0 THEN
    RAISE EXCEPTION 'PAYMENT_AMOUNT_INVALID: received %', v_payment;
  END IF;
  IF ROUND(v_already + v_payment, 2) < ROUND(v_order.total, 2) THEN
    RAISE EXCEPTION 'PAYMENT_AMOUNT_MISMATCH: expected at least %, received %',
      GREATEST(v_order.total - v_already, 0), v_payment;
  END IF;
  v_total_paid := v_already + v_payment;

  INSERT INTO public.payments (
    order_id, provider, reference, gateway_reference, amount, currency,
    status, payer_name, metadata, verified_at
  )
  VALUES (
    p_order_id, p_provider, p_reference, p_gateway_reference,
    v_payment, COALESCE(p_currency, 'NGN'),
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
      'payment_reference', p_reference,
      'amount_paid', v_order.amount_paid,
      'balance_due', 0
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
    amount_paid = v_total_paid,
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
    'payment_reference', p_reference,
    'amount_paid', v_total_paid,
    'balance_due', 0
  );
END;
$$;

REVOKE ALL ON FUNCTION public.mark_order_paid(UUID, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, JSONB, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_order_paid(UUID, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, JSONB, TEXT) TO service_role;

-- ---------------------------------------------------------------------------
-- mark_order_upfront_paid: confirms the online delivery fee for outside-Lagos
-- Pay on Delivery orders without marking the order fully paid or moving stock.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.mark_order_upfront_paid(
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
  v_now TIMESTAMPTZ := NOW();
  v_amount NUMERIC(12,2);
  v_paid NUMERIC(12,2);
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND';
  END IF;

  IF COALESCE(v_order.upfront_amount, 0) <= 0 THEN
    RAISE EXCEPTION 'NO_UPFRONT_AMOUNT_DUE';
  END IF;

  v_amount := COALESCE(p_amount, v_order.upfront_amount);

  IF v_order.payment_status = 'paid' THEN
    RETURN jsonb_build_object(
      'status', 'already_paid',
      'order_id', p_order_id,
      'order_number', v_order.order_number,
      'payment_reference', p_reference,
      'amount_paid', v_order.amount_paid,
      'balance_due', 0
    );
  END IF;

  IF ROUND(v_amount, 2) < ROUND(v_order.upfront_amount, 2) THEN
    RAISE EXCEPTION 'UPFRONT_AMOUNT_MISMATCH: expected %, received %',
      v_order.upfront_amount, v_amount;
  END IF;

  INSERT INTO public.payments (
    order_id, provider, reference, gateway_reference, amount, currency,
    status, payer_name, metadata, verified_at
  )
  VALUES (
    p_order_id, p_provider, p_reference, p_gateway_reference,
    v_amount, COALESCE(p_currency, 'NGN'),
    'paid', p_payer_name,
    COALESCE(p_metadata, '{}'::jsonb) || jsonb_build_object(
      'purpose', 'upfront_delivery_fee',
      'payment_type', 'upfront_delivery_fee'
    ),
    v_now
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

  IF v_order.upfront_paid_at IS NOT NULL THEN
    RETURN jsonb_build_object(
      'status', 'already_paid',
      'order_id', p_order_id,
      'order_number', v_order.order_number,
      'payment_reference', p_reference,
      'amount_paid', v_order.amount_paid,
      'balance_due', GREATEST(v_order.total - COALESCE(v_order.amount_paid, 0), 0)
    );
  END IF;

  v_paid := GREATEST(COALESCE(v_order.amount_paid, 0), v_amount);

  UPDATE public.orders
  SET
    amount_paid = v_paid,
    upfront_paid_at = v_now,
    updated_at = v_now
  WHERE id = p_order_id;

  INSERT INTO public.order_timeline (order_id, status, note, created_by)
  VALUES (
    p_order_id,
    'delivery_fee_paid',
    COALESCE(
      p_note,
      'Delivery fee of ' || v_amount::text || ' confirmed (' || p_reference || '). Balance is due on delivery.'
    ),
    NULL
  );

  RETURN jsonb_build_object(
    'status', 'upfront_paid',
    'order_id', p_order_id,
    'order_number', v_order.order_number,
    'payment_reference', p_reference,
    'amount_paid', v_paid,
    'balance_due', GREATEST(v_order.total - v_paid, 0)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.mark_order_upfront_paid(UUID, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, JSONB, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_order_upfront_paid(UUID, TEXT, TEXT, TEXT, NUMERIC, TEXT, TEXT, JSONB, TEXT) TO service_role;

-- ---------------------------------------------------------------------------
-- Per-state GIG-style door delivery rates (mirrors lib/delivery-zones.ts)
-- ---------------------------------------------------------------------------
UPDATE public.shipping_methods
SET is_active = FALSE
WHERE is_active = TRUE;

UPDATE public.shipping_methods sm
SET
  description = v.description,
  price = v.price,
  estimated_delivery = v.estimated_delivery,
  free_shipping_threshold = NULL,
  is_active = TRUE,
  sort_order = v.sort_order
FROM (
  VALUES
    ('Lagos Delivery', 'Door delivery to Lagos (Lagos hub, 0 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦500/kg.', 2500, '1–2 business days after order confirmation', 0),
    ('Ogun Delivery', 'Door delivery to Ogun (Abeokuta, about 80 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦600/kg.', 4000, '1–2 business days after order confirmation', 1),
    ('Oyo Delivery', 'Door delivery to Oyo (Ibadan, about 130 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦700/kg.', 5000, '2 business days after order confirmation', 2),
    ('Osun Delivery', 'Door delivery to Osun (Osogbo, about 230 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦750/kg.', 5200, '2–3 business days after order confirmation', 3),
    ('Ekiti Delivery', 'Door delivery to Ekiti (Ado-Ekiti, about 360 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦800/kg.', 5500, '2–3 business days after order confirmation', 4),
    ('Ondo Delivery', 'Door delivery to Ondo (Akure, about 300 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦800/kg.', 5500, '2–3 business days after order confirmation', 5),
    ('Edo Delivery', 'Door delivery to Edo (Benin City, about 320 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦800/kg.', 5500, '2–3 business days after order confirmation', 6),
    ('Delta Delivery', 'Door delivery to Delta (Asaba, about 460 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦850/kg.', 5800, '2–3 business days after order confirmation', 7),
    ('Anambra Delivery', 'Door delivery to Anambra (Awka, about 430 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦850/kg.', 5800, '2–3 business days after order confirmation', 8),
    ('Imo Delivery', 'Door delivery to Imo (Owerri, about 530 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦900/kg.', 6000, '3 business days after order confirmation', 9),
    ('Abia Delivery', 'Door delivery to Abia (Umuahia, about 560 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦950/kg.', 6200, '3 business days after order confirmation', 10),
    ('Rivers Delivery', 'Door delivery to Rivers (Port Harcourt, about 620 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,000/kg.', 6500, '3–4 business days after order confirmation', 11),
    ('Bayelsa Delivery', 'Door delivery to Bayelsa (Yenagoa, about 700 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,050/kg.', 6800, '3–4 business days after order confirmation', 12),
    ('Akwa Ibom Delivery', 'Door delivery to Akwa Ibom (Uyo, about 660 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,000/kg.', 6500, '3–4 business days after order confirmation', 13),
    ('Cross River Delivery', 'Door delivery to Cross River (Calabar, about 750 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,100/kg.', 7000, '3–4 business days after order confirmation', 14),
    ('Enugu Delivery', 'Door delivery to Enugu (Enugu, about 500 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦900/kg.', 6000, '3 business days after order confirmation', 15),
    ('Ebonyi Delivery', 'Door delivery to Ebonyi (Abakaliki, about 540 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦950/kg.', 6200, '3 business days after order confirmation', 16),
    ('Kwara Delivery', 'Door delivery to Kwara (Ilorin, about 310 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦750/kg.', 5200, '2–3 business days after order confirmation', 17),
    ('Kogi Delivery', 'Door delivery to Kogi (Lokoja, about 500 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦800/kg.', 5500, '3 business days after order confirmation', 18),
    ('Benue Delivery', 'Door delivery to Benue (Makurdi, about 680 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,050/kg.', 6800, '3–4 business days after order confirmation', 19),
    ('Nasarawa Delivery', 'Door delivery to Nasarawa (Lafia, about 700 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,050/kg.', 6800, '3–4 business days after order confirmation', 20),
    ('FCT - Abuja Delivery', 'Door delivery to FCT - Abuja (Abuja, about 750 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,000/kg.', 6500, '3–4 business days after order confirmation', 21),
    ('Niger Delivery', 'Door delivery to Niger (Minna, about 760 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,050/kg.', 6800, '3–4 business days after order confirmation', 22),
    ('Plateau Delivery', 'Door delivery to Plateau (Jos, about 950 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,150/kg.', 7500, '4 business days after order confirmation', 23),
    ('Kaduna Delivery', 'Door delivery to Kaduna (Kaduna, about 950 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,150/kg.', 7500, '4 business days after order confirmation', 24),
    ('Kano Delivery', 'Door delivery to Kano (Kano, about 1,150 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,250/kg.', 8000, '4–5 business days after order confirmation', 25),
    ('Kebbi Delivery', 'Door delivery to Kebbi (Birnin Kebbi, about 1,050 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,200/kg.', 8000, '4–5 business days after order confirmation', 26),
    ('Zamfara Delivery', 'Door delivery to Zamfara (Gusau, about 1,100 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,250/kg.', 8200, '4–5 business days after order confirmation', 27),
    ('Sokoto Delivery', 'Door delivery to Sokoto (Sokoto, about 1,200 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,300/kg.', 8500, '4–5 business days after order confirmation', 28),
    ('Katsina Delivery', 'Door delivery to Katsina (Katsina, about 1,250 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,300/kg.', 8500, '4–5 business days after order confirmation', 29),
    ('Jigawa Delivery', 'Door delivery to Jigawa (Dutse, about 1,300 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,300/kg.', 8500, '4–5 business days after order confirmation', 30),
    ('Bauchi Delivery', 'Door delivery to Bauchi (Bauchi, about 1,180 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,250/kg.', 8200, '4–5 business days after order confirmation', 31),
    ('Gombe Delivery', 'Door delivery to Gombe (Gombe, about 1,300 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,300/kg.', 8500, '5 business days after order confirmation', 32),
    ('Taraba Delivery', 'Door delivery to Taraba (Jalingo, about 1,200 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,300/kg.', 8500, '4–5 business days after order confirmation', 33),
    ('Adamawa Delivery', 'Door delivery to Adamawa (Yola, about 1,400 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,400/kg.', 9000, '5 business days after order confirmation', 34),
    ('Yobe Delivery', 'Door delivery to Yobe (Damaturu, about 1,500 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,400/kg.', 9000, '5 business days after order confirmation', 35),
    ('Borno (Maiduguri) Delivery', 'Door delivery to Borno (Maiduguri) (Maiduguri hub, about 1,600 km from Lagos). A dedicated Borno route, separate from every other state. Base fee covers the first 1 kg; each extra kg is billed at ₦1,500/kg.', 9500, '5–6 business days after order confirmation', 36)
) AS v(name, description, price, estimated_delivery, sort_order)
WHERE sm.name = v.name;

INSERT INTO public.shipping_methods (
  name, description, price, estimated_delivery, free_shipping_threshold, is_active, sort_order
)
SELECT
  v.name, v.description, v.price, v.estimated_delivery, NULL, TRUE, v.sort_order
FROM (
  VALUES
    ('Lagos Delivery', 'Door delivery to Lagos (Lagos hub, 0 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦500/kg.', 2500, '1–2 business days after order confirmation', 0),
    ('Ogun Delivery', 'Door delivery to Ogun (Abeokuta, about 80 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦600/kg.', 4000, '1–2 business days after order confirmation', 1),
    ('Oyo Delivery', 'Door delivery to Oyo (Ibadan, about 130 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦700/kg.', 5000, '2 business days after order confirmation', 2),
    ('Osun Delivery', 'Door delivery to Osun (Osogbo, about 230 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦750/kg.', 5200, '2–3 business days after order confirmation', 3),
    ('Ekiti Delivery', 'Door delivery to Ekiti (Ado-Ekiti, about 360 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦800/kg.', 5500, '2–3 business days after order confirmation', 4),
    ('Ondo Delivery', 'Door delivery to Ondo (Akure, about 300 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦800/kg.', 5500, '2–3 business days after order confirmation', 5),
    ('Edo Delivery', 'Door delivery to Edo (Benin City, about 320 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦800/kg.', 5500, '2–3 business days after order confirmation', 6),
    ('Delta Delivery', 'Door delivery to Delta (Asaba, about 460 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦850/kg.', 5800, '2–3 business days after order confirmation', 7),
    ('Anambra Delivery', 'Door delivery to Anambra (Awka, about 430 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦850/kg.', 5800, '2–3 business days after order confirmation', 8),
    ('Imo Delivery', 'Door delivery to Imo (Owerri, about 530 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦900/kg.', 6000, '3 business days after order confirmation', 9),
    ('Abia Delivery', 'Door delivery to Abia (Umuahia, about 560 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦950/kg.', 6200, '3 business days after order confirmation', 10),
    ('Rivers Delivery', 'Door delivery to Rivers (Port Harcourt, about 620 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,000/kg.', 6500, '3–4 business days after order confirmation', 11),
    ('Bayelsa Delivery', 'Door delivery to Bayelsa (Yenagoa, about 700 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,050/kg.', 6800, '3–4 business days after order confirmation', 12),
    ('Akwa Ibom Delivery', 'Door delivery to Akwa Ibom (Uyo, about 660 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,000/kg.', 6500, '3–4 business days after order confirmation', 13),
    ('Cross River Delivery', 'Door delivery to Cross River (Calabar, about 750 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,100/kg.', 7000, '3–4 business days after order confirmation', 14),
    ('Enugu Delivery', 'Door delivery to Enugu (Enugu, about 500 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦900/kg.', 6000, '3 business days after order confirmation', 15),
    ('Ebonyi Delivery', 'Door delivery to Ebonyi (Abakaliki, about 540 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦950/kg.', 6200, '3 business days after order confirmation', 16),
    ('Kwara Delivery', 'Door delivery to Kwara (Ilorin, about 310 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦750/kg.', 5200, '2–3 business days after order confirmation', 17),
    ('Kogi Delivery', 'Door delivery to Kogi (Lokoja, about 500 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦800/kg.', 5500, '3 business days after order confirmation', 18),
    ('Benue Delivery', 'Door delivery to Benue (Makurdi, about 680 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,050/kg.', 6800, '3–4 business days after order confirmation', 19),
    ('Nasarawa Delivery', 'Door delivery to Nasarawa (Lafia, about 700 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,050/kg.', 6800, '3–4 business days after order confirmation', 20),
    ('FCT - Abuja Delivery', 'Door delivery to FCT - Abuja (Abuja, about 750 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,000/kg.', 6500, '3–4 business days after order confirmation', 21),
    ('Niger Delivery', 'Door delivery to Niger (Minna, about 760 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,050/kg.', 6800, '3–4 business days after order confirmation', 22),
    ('Plateau Delivery', 'Door delivery to Plateau (Jos, about 950 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,150/kg.', 7500, '4 business days after order confirmation', 23),
    ('Kaduna Delivery', 'Door delivery to Kaduna (Kaduna, about 950 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,150/kg.', 7500, '4 business days after order confirmation', 24),
    ('Kano Delivery', 'Door delivery to Kano (Kano, about 1,150 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,250/kg.', 8000, '4–5 business days after order confirmation', 25),
    ('Kebbi Delivery', 'Door delivery to Kebbi (Birnin Kebbi, about 1,050 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,200/kg.', 8000, '4–5 business days after order confirmation', 26),
    ('Zamfara Delivery', 'Door delivery to Zamfara (Gusau, about 1,100 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,250/kg.', 8200, '4–5 business days after order confirmation', 27),
    ('Sokoto Delivery', 'Door delivery to Sokoto (Sokoto, about 1,200 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,300/kg.', 8500, '4–5 business days after order confirmation', 28),
    ('Katsina Delivery', 'Door delivery to Katsina (Katsina, about 1,250 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,300/kg.', 8500, '4–5 business days after order confirmation', 29),
    ('Jigawa Delivery', 'Door delivery to Jigawa (Dutse, about 1,300 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,300/kg.', 8500, '4–5 business days after order confirmation', 30),
    ('Bauchi Delivery', 'Door delivery to Bauchi (Bauchi, about 1,180 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,250/kg.', 8200, '4–5 business days after order confirmation', 31),
    ('Gombe Delivery', 'Door delivery to Gombe (Gombe, about 1,300 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,300/kg.', 8500, '5 business days after order confirmation', 32),
    ('Taraba Delivery', 'Door delivery to Taraba (Jalingo, about 1,200 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,300/kg.', 8500, '4–5 business days after order confirmation', 33),
    ('Adamawa Delivery', 'Door delivery to Adamawa (Yola, about 1,400 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,400/kg.', 9000, '5 business days after order confirmation', 34),
    ('Yobe Delivery', 'Door delivery to Yobe (Damaturu, about 1,500 km from Lagos). Base fee covers the first 1 kg; each extra kg is billed at ₦1,400/kg.', 9000, '5 business days after order confirmation', 35),
    ('Borno (Maiduguri) Delivery', 'Door delivery to Borno (Maiduguri) (Maiduguri hub, about 1,600 km from Lagos). A dedicated Borno route, separate from every other state. Base fee covers the first 1 kg; each extra kg is billed at ₦1,500/kg.', 9500, '5–6 business days after order confirmation', 36)
) AS v(name, description, price, estimated_delivery, sort_order)
WHERE NOT EXISTS (
  SELECT 1 FROM public.shipping_methods sm WHERE sm.name = v.name
);

-- ---------------------------------------------------------------------------
-- QA remnant cleanup
-- ---------------------------------------------------------------------------
UPDATE public.seo_settings
SET search_console_meta = NULL,
    updated_at = NOW()
WHERE search_console_meta = 'qa-temp-verification';

UPDATE public.site_settings
SET bank_name = NULL,
    bank_account_name = NULL,
    bank_account_number = NULL,
    updated_at = NOW()
WHERE bank_name = 'QA Test Bank';

DELETE FROM public.coupons
WHERE code = 'QATEST10';
