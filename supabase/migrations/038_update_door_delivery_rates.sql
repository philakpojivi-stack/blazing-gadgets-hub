-- ============================================================================
-- MIGRATION 038: UPDATE DOOR DELIVERY ROUTE RATES
-- ============================================================================
-- Syncs shipping_methods base price (first kg, including door-delivery add-on)
-- with the route table in lib/delivery-zones.ts. Safe to run more than once.

UPDATE public.shipping_methods SET price = 3500 WHERE name = 'Lagos Delivery';
UPDATE public.shipping_methods SET price = 5000 WHERE name = 'Ogun Delivery';
UPDATE public.shipping_methods SET price = 6000 WHERE name = 'Oyo Delivery';
UPDATE public.shipping_methods SET price = 6200 WHERE name = 'Osun Delivery';
UPDATE public.shipping_methods SET price = 6600 WHERE name = 'Ekiti Delivery';
UPDATE public.shipping_methods SET price = 6500 WHERE name = 'Ondo Delivery';
UPDATE public.shipping_methods SET price = 7500 WHERE name = 'Edo Delivery';
UPDATE public.shipping_methods SET price = 7800 WHERE name = 'Delta Delivery';
UPDATE public.shipping_methods SET price = 7900 WHERE name = 'Anambra Delivery';
UPDATE public.shipping_methods SET price = 8000 WHERE name = 'Imo Delivery';
UPDATE public.shipping_methods SET price = 8100 WHERE name IN ('Abia Delivery', 'Enugu Delivery');
UPDATE public.shipping_methods SET price = 8300 WHERE name = 'Ebonyi Delivery';
UPDATE public.shipping_methods SET price = 8500 WHERE name IN ('Rivers Delivery', 'Benue Delivery', 'Nasarawa Delivery', 'Niger Delivery');
UPDATE public.shipping_methods SET price = 8800 WHERE name = 'Bayelsa Delivery';
UPDATE public.shipping_methods SET price = 8600 WHERE name = 'Akwa Ibom Delivery';
UPDATE public.shipping_methods SET price = 9000 WHERE name = 'Cross River Delivery';
UPDATE public.shipping_methods SET price = 6300 WHERE name = 'Kwara Delivery';
UPDATE public.shipping_methods SET price = 7200 WHERE name = 'Kogi Delivery';
UPDATE public.shipping_methods SET price = 7350 WHERE name = 'FCT - Abuja Delivery';
UPDATE public.shipping_methods SET price = 9200 WHERE name IN ('Plateau Delivery', 'Kaduna Delivery');
UPDATE public.shipping_methods SET price = 9150 WHERE name = 'Kano Delivery';
UPDATE public.shipping_methods SET price = 9600 WHERE name = 'Kebbi Delivery';
UPDATE public.shipping_methods SET price = 9800 WHERE name IN ('Zamfara Delivery', 'Bauchi Delivery');
UPDATE public.shipping_methods SET price = 10000 WHERE name IN ('Sokoto Delivery', 'Katsina Delivery');
UPDATE public.shipping_methods SET price = 10200 WHERE name IN ('Jigawa Delivery', 'Gombe Delivery', 'Taraba Delivery');
UPDATE public.shipping_methods SET price = 10800 WHERE name = 'Adamawa Delivery';
UPDATE public.shipping_methods SET price = 11200 WHERE name = 'Yobe Delivery';
UPDATE public.shipping_methods SET price = 11500 WHERE name = 'Borno (Maiduguri) Delivery';
