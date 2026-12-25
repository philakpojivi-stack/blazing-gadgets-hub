-- Per-option activation: admins can keep an option group saved for later
-- without showing it to customers or requiring shoppers to choose it.

ALTER TABLE public.product_options
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

-- Existing option groups stay active so current products behave as before.
UPDATE public.product_options
SET is_active = TRUE
WHERE is_active IS NULL;
