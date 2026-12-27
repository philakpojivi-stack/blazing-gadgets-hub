-- 034: Lagos door delivery is ₦2,500 and the free Lagos pickup option is removed.
--
-- The owner's rule: there is no free pickup; customers choose door delivery.
-- Lagos door delivery is charged at ₦2,500 per order, while the other zones
-- keep their existing rates. Safe to run more than once.

UPDATE public.shipping_methods
SET price = 2500,
    free_shipping_threshold = NULL,
    is_active = TRUE
WHERE name = 'Lagos Delivery';

UPDATE public.shipping_methods
SET is_active = FALSE
WHERE name = 'Pickup (Lagos)';

UPDATE public.page_content
SET content = jsonb_set(content, '{deliveryNote}', to_jsonb('Door delivery from ₦2,500'::text)),
    updated_at = NOW()
WHERE slug = 'product'
  AND content ? 'deliveryNote';
