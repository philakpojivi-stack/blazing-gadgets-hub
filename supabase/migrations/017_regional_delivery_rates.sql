-- 017: Regional door delivery rates.
--
--   Lagos                                                   ₦2,000
--   South East, South West, South South & Middle Belt      ₦5,000
--   Far North                                               ₦7,500
--
-- Free-delivery thresholds keep the existing store values (Lagos ₦250,000,
-- other locations ₦350,000). Method names must match lib/delivery-zones.ts
-- (DELIVERY_ZONES). Safe to run more than once.

-- 1. Deactivate superseded per-city / other-state door-delivery rows.
UPDATE public.shipping_methods
SET is_active = FALSE
WHERE name IN (
  'Lagos Flat Delivery',
  'Nationwide Delivery',
  'Nationwide Delivery (Other States)',
  'Abuja (FCT) Delivery',
  'Port Harcourt (Rivers) Delivery',
  'Aba (Abia) Delivery',
  'Kano Delivery'
);

-- 2. Lagos door delivery: ₦2,000.
INSERT INTO public.shipping_methods
  (name, description, price, estimated_delivery, free_shipping_threshold, is_active, sort_order)
SELECT
  'Lagos Delivery',
  'Door delivery within Lagos. Final delivery cost may be confirmed for special locations.',
  2000,
  '1–2 business days after order confirmation',
  250000,
  TRUE,
  0
WHERE NOT EXISTS (
  SELECT 1 FROM public.shipping_methods WHERE name = 'Lagos Delivery'
);

UPDATE public.shipping_methods
SET description = 'Door delivery within Lagos. Final delivery cost may be confirmed for special locations.',
    price = 2000,
    estimated_delivery = '1–2 business days after order confirmation',
    free_shipping_threshold = 250000,
    is_active = TRUE,
    sort_order = 0
WHERE name = 'Lagos Delivery';

-- 3. South East, South West, South South & Middle Belt: ₦5,000.
INSERT INTO public.shipping_methods
  (name, description, price, estimated_delivery, free_shipping_threshold, is_active, sort_order)
SELECT
  'South & Middle Belt Delivery',
  'Door delivery to South East, South West, South South and Middle Belt states. Final delivery cost may be confirmed for special locations.',
  5000,
  '2–4 business days after order confirmation',
  350000,
  TRUE,
  1
WHERE NOT EXISTS (
  SELECT 1 FROM public.shipping_methods WHERE name = 'South & Middle Belt Delivery'
);

UPDATE public.shipping_methods
SET description = 'Door delivery to South East, South West, South South and Middle Belt states. Final delivery cost may be confirmed for special locations.',
    price = 5000,
    estimated_delivery = '2–4 business days after order confirmation',
    free_shipping_threshold = 350000,
    is_active = TRUE,
    sort_order = 1
WHERE name = 'South & Middle Belt Delivery';

-- 4. Far North: ₦7,500.
INSERT INTO public.shipping_methods
  (name, description, price, estimated_delivery, free_shipping_threshold, is_active, sort_order)
SELECT
  'Far North Delivery',
  'Door delivery to Far North states. Final delivery cost may be confirmed for special locations.',
  7500,
  '3–5 business days after order confirmation',
  350000,
  TRUE,
  2
WHERE NOT EXISTS (
  SELECT 1 FROM public.shipping_methods WHERE name = 'Far North Delivery'
);

UPDATE public.shipping_methods
SET description = 'Door delivery to Far North states. Final delivery cost may be confirmed for special locations.',
    price = 7500,
    estimated_delivery = '3–5 business days after order confirmation',
    free_shipping_threshold = 350000,
    is_active = TRUE,
    sort_order = 2
WHERE name = 'Far North Delivery';

-- 5. Keep Lagos pickup free and listed after door-delivery options.
UPDATE public.shipping_methods
SET description = 'Pickup arrangement at our Lagos pickup point, confirmed by our team after order review.',
    price = 0,
    estimated_delivery = 'Pickup details confirmed after order review',
    free_shipping_threshold = NULL,
    is_active = TRUE,
    sort_order = 3
WHERE name = 'Pickup (Lagos)';
