-- 025: Organise the catalogue into two top-level departments:
--   Electronics
--     Computing, Phones and Tablets, Power and Solar Solutions,
--     Accessories and Connectivity, Audio and Wearables,
--     Smart Home and Entertainment (existing categories keep their slugs,
--     images and product assignments).
--   Household & Office Items
--     Home Appliances, Kitchen and Dining, Cleaning and Laundry,
--     Home Essentials, Office Supplies, Office Equipment and Furniture.
--
-- Safe to run more than once.

-- 1. Top-level departments.
INSERT INTO public.categories (name, slug, description, parent_id, sort_order)
VALUES
  (
    'Electronics',
    'electronics',
    'Phones, laptops, audio, TVs, smart home, power and connectivity for home, work and play.',
    NULL,
    0
  ),
  (
    'Household & Office Items',
    'household-and-office',
    'Practical household, kitchen, cleaning and office essentials for everyday living and work.',
    NULL,
    1
  )
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  parent_id = NULL,
  sort_order = EXCLUDED.sort_order;

-- 2. Move the six existing electronics groups under Electronics.
DO $$
DECLARE
  v_electronics UUID;
BEGIN
  SELECT id INTO v_electronics
  FROM public.categories
  WHERE slug = 'electronics'
  LIMIT 1;

  IF v_electronics IS NULL THEN
    RAISE NOTICE 'Electronics department missing; skipping electronics re-parenting.';
    RETURN;
  END IF;

  UPDATE public.categories
  SET parent_id = v_electronics,
      sort_order = CASE slug
        WHEN 'computing' THEN 0
        WHEN 'phones-and-tablets' THEN 1
        WHEN 'power-and-solar-solutions' THEN 2
        WHEN 'accessories-and-connectivity' THEN 3
        WHEN 'audio-and-wearables' THEN 4
        WHEN 'smart-home-and-entertainment' THEN 5
        ELSE sort_order
      END
  WHERE slug IN (
    'computing',
    'phones-and-tablets',
    'power-and-solar-solutions',
    'accessories-and-connectivity',
    'audio-and-wearables',
    'smart-home-and-entertainment'
  );
END $$;

-- 3. Household and office subcategories.
DO $$
DECLARE
  v_household UUID;
BEGIN
  SELECT id INTO v_household
  FROM public.categories
  WHERE slug = 'household-and-office'
  LIMIT 1;

  IF v_household IS NULL THEN
    RAISE NOTICE 'Household & Office Items department missing; skipping subcategories.';
    RETURN;
  END IF;

  INSERT INTO public.categories (name, slug, description, parent_id, sort_order)
  VALUES
    (
      'Home Appliances',
      'home-appliances',
      'Fans, cooling, water and small appliances that make daily home life easier.',
      v_household,
      0
    ),
    (
      'Kitchen and Dining',
      'kitchen-and-dining',
      'Cookware, food preparation, storage and dining essentials for everyday meals.',
      v_household,
      1
    ),
    (
      'Cleaning and Laundry',
      'cleaning-and-laundry',
      'Cleaning tools, laundry care, storage and household supplies.',
      v_household,
      2
    ),
    (
      'Home Essentials',
      'home-essentials',
      'Lighting, organization, decor and practical items for everyday living.',
      v_household,
      3
    ),
    (
      'Office Supplies',
      'office-supplies',
      'Stationery, paper, filing and everyday office consumables.',
      v_household,
      4
    ),
    (
      'Office Equipment and Furniture',
      'office-equipment-and-furniture',
      'Desks, chairs, printers, shredders and equipment for productive workspaces.',
      v_household,
      5
    )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    parent_id = EXCLUDED.parent_id,
    sort_order = EXCLUDED.sort_order;
END $$;
