-- 027: Surface specific gadget categories under Household & Office Items.
--
-- The storefront now has one umbrella department (Household & Office Items)
-- whose direct children are the categories shoppers actually browse:
--   Phones and Tablets, Laptops, Projectors, Electronics,
--   Home Appliances, Kitchen and Dining, Cleaning and Laundry,
--   Home Essentials, Office Supplies, Office Equipment and Furniture.
--
-- Product assignments, category images and slugs stay untouched so existing
-- product URLs and filters keep working. Safe to run more than once.

UPDATE public.categories
SET
  name = 'Household & Office Items',
  description = 'Phones, laptops, projectors, electronics and practical household and office essentials.',
  parent_id = NULL,
  sort_order = 0
WHERE slug = 'household-and-office';

DO $$
DECLARE
  v_household UUID;
  v_laptops UUID;
BEGIN
  SELECT id INTO v_household
  FROM public.categories
  WHERE slug = 'household-and-office'
  LIMIT 1;

  IF v_household IS NULL THEN
    RAISE NOTICE 'Household & Office Items department missing; skipping category re-parenting.';
    RETURN;
  END IF;

  -- Make sure the requested gadget groups exist.
  INSERT INTO public.categories (name, slug, description, parent_id, sort_order)
  VALUES (
    'Projectors',
    'projectors',
    'Home, office and portable projectors for movies, meetings and learning.',
    v_household,
    2
  )
  ON CONFLICT (slug) DO NOTHING;

  -- Electronics becomes a specific child category (TVs, audio, power, smart
  -- home, accessories and connectivity), no longer a competing top-level root.
  UPDATE public.categories
  SET
    name = 'Electronics',
    description = 'TVs, audio, wearables, power, smart home, accessories and connectivity.',
    parent_id = v_household,
    sort_order = 3
  WHERE slug = 'electronics';

  -- Lead gadget categories directly under Household & Office Items.
  UPDATE public.categories
  SET parent_id = v_household, sort_order = 0
  WHERE slug = 'phones-and-tablets';

  UPDATE public.categories
  SET
    name = 'Laptops',
    description = 'Laptops and laptop & computer accessories for study, work and business.',
    parent_id = v_household,
    sort_order = 1
  WHERE slug = 'laptops';

  UPDATE public.categories
  SET parent_id = v_household, sort_order = 2
  WHERE slug = 'projectors';

  -- Keep laptop/computing accessories nested under Laptops instead of a
  -- separate broad Computing group.
  SELECT id INTO v_laptops
  FROM public.categories
  WHERE slug = 'laptops'
  LIMIT 1;

  IF v_laptops IS NOT NULL THEN
    UPDATE public.categories
    SET parent_id = v_laptops, sort_order = 0
    WHERE slug = 'computer-accessories';
  END IF;

  -- Household & office categories follow the gadget groups.
  UPDATE public.categories
  SET sort_order = CASE slug
    WHEN 'home-appliances' THEN 4
    WHEN 'kitchen-and-dining' THEN 5
    WHEN 'cleaning-and-laundry' THEN 6
    WHEN 'home-essentials' THEN 7
    WHEN 'office-supplies' THEN 8
    WHEN 'office-equipment-and-furniture' THEN 9
    ELSE sort_order
  END
  WHERE slug IN (
    'home-appliances',
    'kitchen-and-dining',
    'cleaning-and-laundry',
    'home-essentials',
    'office-supplies',
    'office-equipment-and-furniture'
  );

  -- Keep the Electronics sub-groups ordered from most to least browsed.
  UPDATE public.categories
  SET sort_order = CASE slug
    WHEN 'audio-and-wearables' THEN 0
    WHEN 'power-and-solar-solutions' THEN 1
    WHEN 'accessories-and-connectivity' THEN 2
    WHEN 'smart-home-and-entertainment' THEN 3
    ELSE sort_order
  END
  WHERE slug IN (
    'audio-and-wearables',
    'power-and-solar-solutions',
    'accessories-and-connectivity',
    'smart-home-and-entertainment'
  );

  -- Remove the now-empty Computing wrapper only when nothing references it.
  DELETE FROM public.categories c
  WHERE c.slug = 'computing'
    AND NOT EXISTS (SELECT 1 FROM public.products p WHERE p.category_id = c.id)
    AND NOT EXISTS (SELECT 1 FROM public.categories child WHERE child.parent_id = c.id);
END $$;
