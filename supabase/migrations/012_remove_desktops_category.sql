-- 012: Remove "Desktops and Monitors" from under Computing so Computing
-- holds only Laptops and Laptop & Computer Accessories.
-- Safe to run more than once.

DO $$
DECLARE
  v_computing UUID;
  v_desktops UUID;
BEGIN
  SELECT id INTO v_computing
  FROM public.categories
  WHERE slug = 'computing' AND parent_id IS NULL
  LIMIT 1;

  SELECT id INTO v_desktops
  FROM public.categories
  WHERE slug = 'desktops-and-monitors'
  LIMIT 1;

  IF v_desktops IS NOT NULL THEN
    -- Keep any products that were filed there by moving them to Computing.
    IF v_computing IS NOT NULL THEN
      UPDATE public.products
      SET category_id = v_computing
      WHERE category_id = v_desktops;
    END IF;

    DELETE FROM public.categories
    WHERE id = v_desktops
      AND NOT EXISTS (SELECT 1 FROM public.products p WHERE p.category_id = v_desktops);
  END IF;

  IF v_computing IS NOT NULL THEN
    UPDATE public.categories
    SET description = 'Laptops and laptop & computer accessories for study, work and business.'
    WHERE id = v_computing;

    UPDATE public.categories
    SET sort_order = 1
    WHERE slug = 'computer-accessories' AND parent_id = v_computing;
  END IF;
END $$;
