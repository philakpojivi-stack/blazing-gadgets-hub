-- 028: Promote the specific gadget and household groups to top-level
-- categories so the storefront spreads them out instead of nesting every
-- category under one umbrella. Each group keeps its own subcategories.
--
--   Phones and Tablets (Smartphones, Tablets, Phone Accessories)
--   Laptops (Laptop & Computer Accessories)
--   Projectors
--   Electronics (Audio and Wearables, Power and Solar Solutions,
--                Accessories and Connectivity, Smart Home and Entertainment)
--   Home Appliances, Kitchen and Dining, Cleaning and Laundry,
--   Home Essentials, Office Supplies, Office Equipment and Furniture
--
-- Safe to run more than once.

DO $$
DECLARE
  v_household UUID;
BEGIN
  SELECT id INTO v_household
  FROM public.categories
  WHERE slug = 'household-and-office'
  LIMIT 1;

  IF v_household IS NULL THEN
    -- Already promoted.
    RETURN;
  END IF;

  UPDATE public.categories
  SET
    parent_id = NULL,
    sort_order = CASE slug
      WHEN 'phones-and-tablets' THEN 0
      WHEN 'laptops' THEN 1
      WHEN 'projectors' THEN 2
      WHEN 'electronics' THEN 3
      WHEN 'home-appliances' THEN 4
      WHEN 'kitchen-and-dining' THEN 5
      WHEN 'cleaning-and-laundry' THEN 6
      WHEN 'home-essentials' THEN 7
      WHEN 'office-supplies' THEN 8
      WHEN 'office-equipment-and-furniture' THEN 9
      ELSE sort_order
    END
  WHERE parent_id = v_household;

  DELETE FROM public.categories c
  WHERE c.id = v_household
    AND NOT EXISTS (SELECT 1 FROM public.products p WHERE p.category_id = c.id)
    AND NOT EXISTS (
      SELECT 1 FROM public.categories child WHERE child.parent_id = c.id
    );
END $$;
