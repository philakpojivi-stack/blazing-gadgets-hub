-- 014: Location-based door delivery rates + ₦1,500 markup on Jumia Delivery.
--
-- Base rates are the small-package examples published on Jumia Delivery
-- (https://vendorhub.jumia.com.ng/jumia_delivery):
--   Lagos – Lagos         ₦1,400  -> ₦2,900
--   Lagos – Abuja         ₦1,700  -> ₦3,200
--   Lagos – Port Harcourt ₦1,700  -> ₦3,200
--   Lagos – Aba           ₦1,600  -> ₦3,100
--   Lagos – Kano          ₦1,600  -> ₦3,100
--   Other states          ₦1,600  -> ₦3,100
--
-- Method names must match lib/delivery-zones.ts (DELIVERY_ZONES).
-- Free-delivery thresholds keep the existing store values (Lagos ₦250,000,
-- other locations ₦350,000). Safe to run more than once.

-- 1. Reuse the old flat Lagos / Nationwide rows as the Lagos and Other States zones.
UPDATE public.shipping_methods
SET name = 'Lagos Delivery',
    description = 'Door delivery within Lagos. Final delivery cost may be confirmed for special locations.',
    price = 2900,
    estimated_delivery = '1–2 business days after order confirmation',
    free_shipping_threshold = 250000,
    is_active = TRUE,
    sort_order = 0
WHERE name IN ('Lagos Flat Delivery', 'Lagos Delivery');

UPDATE public.shipping_methods
SET name = 'Nationwide Delivery (Other States)',
    description = 'Door delivery to other Nigerian states. Final delivery cost may be confirmed for special locations.',
    price = 3100,
    estimated_delivery = '3–5 business days after order confirmation',
    free_shipping_threshold = 350000,
    is_active = TRUE,
    sort_order = 5
WHERE name IN ('Nationwide Delivery', 'Nationwide Delivery (Other States)');

-- 2. Add the named city/state zones if they do not exist yet.
INSERT INTO public.shipping_methods
  (name, description, price, estimated_delivery, free_shipping_threshold, is_active, sort_order)
SELECT
  'Abuja (FCT) Delivery',
  'Door delivery to Abuja (FCT). Final delivery cost may be confirmed for special locations.',
  3200,
  '2–3 business days after order confirmation',
  350000,
  TRUE,
  1
WHERE NOT EXISTS (
  SELECT 1 FROM public.shipping_methods WHERE name = 'Abuja (FCT) Delivery'
);

INSERT INTO public.shipping_methods
  (name, description, price, estimated_delivery, free_shipping_threshold, is_active, sort_order)
SELECT
  'Port Harcourt (Rivers) Delivery',
  'Door delivery to Port Harcourt and Rivers State. Final delivery cost may be confirmed for special locations.',
  3200,
  '2–3 business days after order confirmation',
  350000,
  TRUE,
  2
WHERE NOT EXISTS (
  SELECT 1 FROM public.shipping_methods WHERE name = 'Port Harcourt (Rivers) Delivery'
);

INSERT INTO public.shipping_methods
  (name, description, price, estimated_delivery, free_shipping_threshold, is_active, sort_order)
SELECT
  'Aba (Abia) Delivery',
  'Door delivery to Aba and Abia State. Final delivery cost may be confirmed for special locations.',
  3100,
  '3–4 business days after order confirmation',
  350000,
  TRUE,
  3
WHERE NOT EXISTS (
  SELECT 1 FROM public.shipping_methods WHERE name = 'Aba (Abia) Delivery'
);

INSERT INTO public.shipping_methods
  (name, description, price, estimated_delivery, free_shipping_threshold, is_active, sort_order)
SELECT
  'Kano Delivery',
  'Door delivery to Kano State. Final delivery cost may be confirmed for special locations.',
  3100,
  '3–5 business days after order confirmation',
  350000,
  TRUE,
  4
WHERE NOT EXISTS (
  SELECT 1 FROM public.shipping_methods WHERE name = 'Kano Delivery'
);

-- 3. Keep Lagos pickup free and listed after door-delivery options.
UPDATE public.shipping_methods
SET description = 'Pickup arrangement at our Lagos pickup point, confirmed by our team after order review.',
    price = 0,
    estimated_delivery = 'Pickup details confirmed after order review',
    free_shipping_threshold = NULL,
    is_active = TRUE,
    sort_order = 6
WHERE name = 'Pickup (Lagos)';
