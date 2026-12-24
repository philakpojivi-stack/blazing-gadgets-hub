-- 018: No free shipping on any order amount.
--
-- The owner's rule: every door-delivery order pays its zone fee
-- (Lagos ₦2,000, South & Middle Belt ₦5,000, Far North ₦7,500) regardless of
-- cart value. Pickup in Lagos stays free. Clearing the threshold on every
-- shipping method guarantees no method can waive the fee.
-- Safe to run more than once.

UPDATE public.shipping_methods
SET free_shipping_threshold = NULL;

-- Belt-and-braces: default the column to NULL so future rows cannot opt into
-- free shipping unless explicitly set.
ALTER TABLE public.shipping_methods
  ALTER COLUMN free_shipping_threshold SET DEFAULT NULL;
