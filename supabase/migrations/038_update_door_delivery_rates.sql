-- ============================================================================
-- MIGRATION 038: UPDATE DOOR DELIVERY ROUTE RATES
-- ============================================================================
-- Syncs shipping_methods base price (distance-based rate from Lagos) with
-- lib/delivery-zones.ts. Loads ₦2,000 (Lagos) rising to ₦6,000 at the longest
-- route (Borno). Size/multiplicity surcharges are calculated in the app.
-- Safe to run more than once.

UPDATE public.shipping_methods SET price = 2000 WHERE name = 'Lagos Delivery';
UPDATE public.shipping_methods SET price = 2200 WHERE name = 'Ogun Delivery';
UPDATE public.shipping_methods SET price = 2300 WHERE name = 'Oyo Delivery';
UPDATE public.shipping_methods SET price = 2600 WHERE name = 'Osun Delivery';
UPDATE public.shipping_methods SET price = 2750 WHERE name = 'Ondo Delivery';
UPDATE public.shipping_methods SET price = 2800 WHERE name IN ('Kwara Delivery', 'Edo Delivery');
UPDATE public.shipping_methods SET price = 2900 WHERE name = 'Ekiti Delivery';
UPDATE public.shipping_methods SET price = 3100 WHERE name = 'Anambra Delivery';
UPDATE public.shipping_methods SET price = 3150 WHERE name = 'Delta Delivery';
UPDATE public.shipping_methods SET price = 3250 WHERE name IN ('Enugu Delivery', 'Kogi Delivery');
UPDATE public.shipping_methods SET price = 3300 WHERE name = 'Imo Delivery';
UPDATE public.shipping_methods SET price = 3350 WHERE name = 'Ebonyi Delivery';
UPDATE public.shipping_methods SET price = 3400 WHERE name = 'Abia Delivery';
UPDATE public.shipping_methods SET price = 3550 WHERE name = 'Rivers Delivery';
UPDATE public.shipping_methods SET price = 3650 WHERE name = 'Akwa Ibom Delivery';
UPDATE public.shipping_methods SET price = 3700 WHERE name = 'Benue Delivery';
UPDATE public.shipping_methods SET price = 3750 WHERE name IN ('Nasarawa Delivery', 'Bayelsa Delivery');
UPDATE public.shipping_methods SET price = 3900 WHERE name IN ('Cross River Delivery', 'FCT - Abuja Delivery', 'Niger Delivery');
UPDATE public.shipping_methods SET price = 4400 WHERE name IN ('Plateau Delivery', 'Kaduna Delivery');
UPDATE public.shipping_methods SET price = 4600 WHERE name = 'Kebbi Delivery';
UPDATE public.shipping_methods SET price = 4750 WHERE name = 'Zamfara Delivery';
UPDATE public.shipping_methods SET price = 4900 WHERE name = 'Kano Delivery';
UPDATE public.shipping_methods SET price = 4950 WHERE name = 'Bauchi Delivery';
UPDATE public.shipping_methods SET price = 5000 WHERE name IN ('Sokoto Delivery', 'Taraba Delivery');
UPDATE public.shipping_methods SET price = 5100 WHERE name = 'Katsina Delivery';
UPDATE public.shipping_methods SET price = 5250 WHERE name IN ('Jigawa Delivery', 'Gombe Delivery');
UPDATE public.shipping_methods SET price = 5500 WHERE name = 'Adamawa Delivery';
UPDATE public.shipping_methods SET price = 5750 WHERE name = 'Yobe Delivery';
UPDATE public.shipping_methods SET price = 6000 WHERE name = 'Borno (Maiduguri) Delivery';
