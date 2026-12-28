-- ============================================================================
-- MIGRATION 038: UPDATE DOOR DELIVERY ROUTE RATES
-- ============================================================================
-- Syncs shipping_methods base price (first kg, including door-delivery add-on)
-- with the route table in lib/delivery-zones.ts.
-- Lagos is ₦2,000; every other state is capped at ₦7,000.
-- Safe to run more than once.

UPDATE public.shipping_methods SET price = 2000 WHERE name = 'Lagos Delivery';
UPDATE public.shipping_methods SET price = 5000 WHERE name = 'Ogun Delivery';
UPDATE public.shipping_methods SET price = 6000 WHERE name = 'Oyo Delivery';
UPDATE public.shipping_methods SET price = 6200 WHERE name = 'Osun Delivery';
UPDATE public.shipping_methods SET price = 6600 WHERE name = 'Ekiti Delivery';
UPDATE public.shipping_methods SET price = 6500 WHERE name = 'Ondo Delivery';
UPDATE public.shipping_methods SET price = 6300 WHERE name = 'Kwara Delivery';
UPDATE public.shipping_methods
SET price = 7000
WHERE name NOT IN (
  'Lagos Delivery',
  'Ogun Delivery',
  'Oyo Delivery',
  'Osun Delivery',
  'Ekiti Delivery',
  'Ondo Delivery',
  'Kwara Delivery'
);
