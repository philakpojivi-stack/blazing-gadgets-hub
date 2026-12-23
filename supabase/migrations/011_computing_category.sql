-- 011: Group laptops and computer accessories under a single "Computing"
-- category, mirroring Correct Gadgets' /categories/computing structure.
-- Safe to run more than once.

DO $$
DECLARE
  v_computing UUID;
  v_computer_acc UUID;
  v_hubs UUID;
BEGIN
  -- 1. Rename the top-level computers category to Computing.
  UPDATE public.categories
  SET name = 'Computing',
      slug = 'computing',
      sort_order = 0,
      description = 'Laptops, desktops, monitors and laptop & computer accessories for study, work and business.'
  WHERE slug = 'computers-and-laptops'
    AND parent_id IS NULL;

  UPDATE public.categories
  SET name = 'Computing',
      sort_order = 0,
      description = 'Laptops, desktops, monitors and laptop & computer accessories for study, work and business.'
  WHERE slug = 'computing'
    AND parent_id IS NULL;

  SELECT id INTO v_computing
  FROM public.categories
  WHERE slug = 'computing' AND parent_id IS NULL
  LIMIT 1;

  IF v_computing IS NULL THEN
    RAISE NOTICE 'Computing category not found; skipping child reconciliation.';
    RETURN;
  END IF;

  -- 2. Keep the three Computing subcategories under the Computing parent.
  UPDATE public.categories
  SET name = 'Laptops', parent_id = v_computing, sort_order = 0
  WHERE slug = 'laptops';

  UPDATE public.categories
  SET name = 'Desktops and Monitors', parent_id = v_computing, sort_order = 1
  WHERE slug = 'desktops-and-monitors';

  UPDATE public.categories
  SET name = 'Laptop & Computer Accessories',
      parent_id = v_computing,
      sort_order = 2,
      description = 'Mice, keyboards, laptop stands, USB hubs, docking stations, cables and other laptop and computer accessories.'
  WHERE slug = 'computer-accessories';

  -- 3. Hubs and docking stations are computer accessories: move their products
  --    into Laptop & Computer Accessories and drop the redundant subcategory.
  SELECT id INTO v_computer_acc FROM public.categories WHERE slug = 'computer-accessories' LIMIT 1;
  SELECT id INTO v_hubs FROM public.categories WHERE slug = 'hubs-and-docking' LIMIT 1;

  IF v_computer_acc IS NOT NULL AND v_hubs IS NOT NULL THEN
    UPDATE public.products
    SET category_id = v_computer_acc
    WHERE category_id = v_hubs;

    DELETE FROM public.categories
    WHERE id = v_hubs
      AND NOT EXISTS (SELECT 1 FROM public.products p WHERE p.category_id = v_hubs);
  END IF;
END $$;
