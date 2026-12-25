-- 032: Refine the Phones and Tablets and Laptops subcategories.
--
--   Phones and Tablets
--     Mobile Phones      (existing slug: smartphones)
--     Tablets
--     Mobile Accessories (existing slug: phone-accessories)
--   Laptops
--     Laptops
--     Laptop Accessories (existing slug: computer-accessories)
--
-- Phone and laptop products keep their category ids. Slugs stay unchanged so
-- saved links, product assignments and admin variation suggestions keep
-- working; only the shopper-facing names change. Laptop products currently
-- sitting directly on the top-level Laptops category are moved into the new
-- Laptops subcategory so the child actually lists them. Safe to run more
-- than once.

-- 1. Phones and Tablets subcategories.
UPDATE public.categories
SET name = 'Mobile Phones',
    description = 'Android and iOS smartphones for every budget.'
WHERE slug = 'smartphones';

UPDATE public.categories
SET name = 'Mobile Accessories',
    description = 'Cases, screen guards, chargers, power banks and phone accessories.'
WHERE slug = 'phone-accessories';

DO $$
DECLARE
  v_phones UUID;
  v_laptops UUID;
  v_laptop_computers UUID;
BEGIN
  SELECT id INTO v_phones
  FROM public.categories
  WHERE slug = 'phones-and-tablets'
  LIMIT 1;

  IF v_phones IS NOT NULL THEN
    UPDATE public.categories
    SET parent_id = v_phones,
        sort_order = CASE slug
          WHEN 'smartphones' THEN 0
          WHEN 'tablets' THEN 1
          WHEN 'phone-accessories' THEN 2
          ELSE sort_order
        END
    WHERE slug IN (
      'smartphones',
      'tablets',
      'phone-accessories'
    );
  END IF;

  -- 2. Laptops subcategories: Laptops + Laptop Accessories.
  SELECT id INTO v_laptops
  FROM public.categories
  WHERE slug = 'laptops' AND parent_id IS NULL
  LIMIT 1;

  IF v_laptops IS NULL THEN
    RAISE NOTICE 'Top-level Laptops category missing; skipping Laptops subcategories.';
    RETURN;
  END IF;

  INSERT INTO public.categories (name, slug, description, parent_id, sort_order)
  VALUES (
    'Laptops',
    'laptop-computers',
    'New and used laptops for study, work, business and gaming.',
    v_laptops,
    0
  )
  ON CONFLICT (slug) DO UPDATE
  SET name = EXCLUDED.name,
      parent_id = EXCLUDED.parent_id,
      sort_order = 0
  RETURNING id INTO v_laptop_computers;

  IF v_laptop_computers IS NULL THEN
    SELECT id INTO v_laptop_computers
    FROM public.categories
    WHERE slug = 'laptop-computers'
    LIMIT 1;
  END IF;

  UPDATE public.categories
  SET name = 'Laptop Accessories',
      description = 'Laptop bags, chargers, keyboards, mice, docking stations and computer accessories.',
      parent_id = v_laptops,
      sort_order = 1
  WHERE slug = 'computer-accessories';

  -- Move products that were sitting directly on the top-level Laptops
  -- category into the Laptops subcategory (parent counts still include them).
  IF v_laptop_computers IS NOT NULL THEN
    UPDATE public.products
    SET category_id = v_laptop_computers
    WHERE category_id = v_laptops;
  END IF;
END $$;
