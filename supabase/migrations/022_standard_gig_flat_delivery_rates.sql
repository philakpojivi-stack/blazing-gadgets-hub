-- ============================================================================
-- MIGRATION 022: STANDARD FLAT GIG LOGISTICS DELIVERY RATES FROM LAGOS
-- ============================================================================
-- Syncs shipping_methods table prices with the flat GIG Logistics rates
-- (starting at ₦2,000 for Lagos, no weight calculation) in lib/delivery-zones.ts.

UPDATE public.shipping_methods SET price = 2000 WHERE name = 'Lagos Delivery';
UPDATE public.shipping_methods SET price = 3500 WHERE name = 'Ogun Delivery';
UPDATE public.shipping_methods SET price = 4000 WHERE name = 'Oyo Delivery';
UPDATE public.shipping_methods SET price = 4500 WHERE name = 'Osun Delivery';
UPDATE public.shipping_methods SET price = 5000 WHERE name IN ('Ekiti Delivery', 'Ondo Delivery', 'Edo Delivery', 'Kwara Delivery');
UPDATE public.shipping_methods SET price = 5500 WHERE name IN ('Delta Delivery', 'Anambra Delivery', 'Kogi Delivery');
UPDATE public.shipping_methods SET price = 6000 WHERE name IN ('Enugu Delivery', 'Imo Delivery', 'Abia Delivery', 'Ebonyi Delivery');
UPDATE public.shipping_methods SET price = 6500 WHERE name IN ('Rivers Delivery', 'Bayelsa Delivery', 'Akwa Ibom Delivery', 'Nasarawa Delivery', 'FCT - Abuja Delivery', 'Niger Delivery');
UPDATE public.shipping_methods SET price = 7000 WHERE name IN ('Cross River Delivery', 'Benue Delivery');
UPDATE public.shipping_methods SET price = 7500 WHERE name IN ('Plateau Delivery', 'Kaduna Delivery');
UPDATE public.shipping_methods SET price = 8000 WHERE name IN ('Kano Delivery', 'Kebbi Delivery', 'Bauchi Delivery');
UPDATE public.shipping_methods SET price = 8500 WHERE name IN ('Zamfara Delivery', 'Sokoto Delivery', 'Katsina Delivery', 'Jigawa Delivery', 'Gombe Delivery', 'Taraba Delivery');
UPDATE public.shipping_methods SET price = 9500 WHERE name IN ('Adamawa Delivery', 'Yobe Delivery');
UPDATE public.shipping_methods SET price = 11000 WHERE name = 'Borno (Maiduguri) Delivery';
