-- ============================================================================
-- 007 — PAYSTACK INTEGRATION
-- ============================================================================
-- Target: Account Project (`ohylryrmyvzcevtthwsn`).
-- Forward-only follow-up to 006. Safe to re-run.
-- ============================================================================

-- Function: Initialize Paystack payment for an order
CREATE OR REPLACE FUNCTION public.initialize_paystack_payment(
  p_email TEXT,
  p_amount INTEGER,
  p_reference TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_payment public.payments%ROWTYPE;
  v_now TIMESTAMPTZ := NOW();
  v_amount_ngn NUMERIC(12,2) := p_amount / 100; -- Convert kobo to NGN
BEGIN
  -- Find an unpaid order for this customer
  SELECT * INTO v_order FROM public.orders
  WHERE payment_status = 'pending'
    AND LOWER(payer_email) = LOWER(p_email)
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NO_PENDING_ORDER_FOUND: No pending order found for email %', p_email;
  END IF;

  -- Initialize payment record
  INSERT INTO public.payments (
    order_id, provider, reference, gateway_reference, amount, currency,
    status, payer_name, metadata, verified_at
  )
  VALUES (
    v_order.id, 'paystack', p_reference, '', v_amount_ngn, 'NGN',
    'pending', v_order.email, '{}'::jsonb, v_now
  )
  ON CONFLICT (reference) DO UPDATE SET
    gateway_reference = COALESCE(EXCLUDED.gateway_reference, public.payments.gateway_reference),
    amount = EXCLUDED.amount,
    currency = EXCLUDED.currency,
    status = 'pending',
    payer_name = COALESCE(EXCLUDED.payer_name, public.payments.payer_name),
    metadata = public.payments.metadata || EXCLUDED.metadata,
    updated_at = v_now;

  -- Return order and payment info for frontend integration
  RETURN jsonb_build_object(
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'amount', v_amount_ngn,
    'currency', 'NGN',
    'reference', p_reference,
    'payment_status', v_order.payment_status,
    'fulfillment_status', v_order.fulfillment_status,
    'customer_email', v_order.email
  );
END;
$$;

REVOKE ALL ON FUNCTION public.initialize_paystack_payment(TEXT, INTEGER, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.initialize_paystack_payment(TEXT, INTEGER, TEXT) TO service_role;

-- Function: Check payment status
CREATE OR REPLACE FUNCTION public.check_paystack_status(
  p_reference TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_payment public.payments%ROWTYPE;
  v_order public.orders%ROWTYPE;
BEGIN
  SELECT * INTO v_payment FROM public.payments
  WHERE reference = p_reference
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'status', 'not_found',
      'message', 'Payment record not found'
    );
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = v_payment.order_id;

  RETURN jsonb_build_object(
    'status', v_payment.status,
    'amount', v_payment.amount,
    'currency', v_payment.currency,
    'provider', v_payment.provider,
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'paid_at', v_payment.verified_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.check_paystack_status(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_paystack_status(TEXT) TO service_role;