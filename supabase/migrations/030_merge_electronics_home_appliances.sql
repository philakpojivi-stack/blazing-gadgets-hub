-- 030: Merge "Electronics" and "Home Appliances"; put Projectors under the
-- merged category. Power/Solar stays under it (Power and Solar Solutions).
-- Safe to run more than once.

DO $$
DECLARE
  elec uuid;
  appl uuid;
  proj uuid;
BEGIN
  SELECT id INTO elec FROM public.categories WHERE slug IN ('electronics', 'electronics-and-home-appliances') LIMIT 1;
  SELECT id INTO appl FROM public.categories WHERE slug = 'home-appliances' LIMIT 1;
  SELECT id INTO proj FROM public.categories WHERE slug = 'projectors' LIMIT 1;

  IF elec IS NULL THEN
    RAISE NOTICE 'Electronics category not found; skipping merge.';
    RETURN;
  END IF;

  -- 1. Move any Home Appliances products and subcategories into Electronics.
  IF appl IS NOT NULL THEN
    UPDATE public.products SET category_id = elec WHERE category_id = appl;
    UPDATE public.categories SET parent_id = elec WHERE parent_id = appl;
    DELETE FROM public.categories WHERE id = appl;
  END IF;

  -- 2. Rename Electronics to the merged category.
  UPDATE public.categories
  SET name = 'Electronics and Home Appliances',
      slug = 'electronics-and-home-appliances',
      description = 'TVs, audio, wearables, solar and power, home appliances, projectors and smart home.',
      sort_order = 2
  WHERE id = elec;

  -- 3. Projectors become a child of the merged category.
  IF proj IS NOT NULL THEN
    UPDATE public.categories
    SET parent_id = elec, sort_order = 4
    WHERE id = proj;
  END IF;

  -- 4. Tidy top-level ordering.
  UPDATE public.categories SET sort_order = 3 WHERE slug = 'kitchen-and-dining';
  UPDATE public.categories SET sort_order = 4 WHERE slug = 'cleaning-and-laundry';
  UPDATE public.categories SET sort_order = 5 WHERE slug = 'office-supplies';
END $$;
