-- 033: Lagos door delivery is a paid delivery option at ₦1,600.
--
-- The owner's rule: Lagos door delivery is not free — customers pay a ₦1,600
-- delivery fee. Keep the fee visible and active, and make sure no free-shipping
-- threshold can waive it. Pickup in Lagos stays a separate free option.
-- Safe to run more than once.

UPDATE public.shipping_methods
SET price = 1600,
    free_shipping_threshold = NULL,
    is_active = TRUE
WHERE name = 'Lagos Delivery';
