-- ============================================================================
-- 009 — PAY ON DELIVERY
-- ============================================================================
-- Forward-only follow-up to 008. Safe to re-run.
-- Adds settings for Pay on Delivery and allows the provider value in payments.
-- ============================================================================

ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS pay_on_delivery_enabled BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS pay_on_delivery_note TEXT;

-- Widen payments.provider check to include pay_on_delivery. The application
-- stores pending Pay on Delivery payment rows as 'manual' for compatibility,
-- but allowing the value keeps admin/manual finalization flexible.
ALTER TABLE public.payments DROP CONSTRAINT IF EXISTS payments_provider_check;
ALTER TABLE public.payments
  ADD CONSTRAINT payments_provider_check
  CHECK (provider IN ('paystack', 'flutterwave', 'bank_transfer', 'pay_on_delivery', 'manual'));

UPDATE public.site_settings
SET pay_on_delivery_enabled = TRUE
WHERE pay_on_delivery_enabled IS NULL;
