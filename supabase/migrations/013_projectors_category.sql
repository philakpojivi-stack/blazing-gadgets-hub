-- 013: Add a Projectors subcategory under Smart Home and Entertainment.
-- Projectors sit alongside TVs and Home Theatre and Gaming and Streaming.
-- Safe to run more than once.

DO $$
DECLARE
  v_parent UUID;
BEGIN
  SELECT id INTO v_parent
  FROM public.categories
  WHERE slug = 'smart-home-and-entertainment' AND parent_id IS NULL
  LIMIT 1;

  IF v_parent IS NULL THEN
    RAISE NOTICE 'Smart Home and Entertainment category not found; skipping Projectors.';
    RETURN;
  END IF;

  INSERT INTO public.categories (name, slug, description, parent_id, sort_order)
  VALUES (
    'Projectors',
    'projectors',
    'Home, office and portable projectors for movies, presentations and gaming.',
    v_parent,
    3
  )
  ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    parent_id = EXCLUDED.parent_id,
    sort_order = EXCLUDED.sort_order;
END $$;
