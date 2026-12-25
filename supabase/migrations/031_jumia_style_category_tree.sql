-- 031: Final storefront category tree.
--
-- Modelled on the way Jumia splits Appliances and Electronics into their own
-- departments, while keeping our own category decisions:
--   * Every group is a top-level category with its own subcategory listing.
--   * Electronics and Appliances are separate top-level categories.
--   * Solar and Power is its own top-level category (never nested under
--     Electronics or Appliances).
--   * Storage devices, memory cards, routers and MiFi sit together in
--     "Storage, Routers and MiFi".
--   * Kitchen and Dining, Cleaning and Laundry, Office Supplies are removed.
--   * Phones and Tablets and Laptops stay top-level.
--
-- Existing category ids and slugs are kept where shoppers already browse
-- them, so product assignments and old links keep working. Safe to run more
-- than once.

-- 1. Remove the unwanted household/office categories. Any product still
--    pointing at them is unassigned first so the delete cannot fail on a FK.
UPDATE public.products
SET category_id = NULL
WHERE category_id IN (
  SELECT id FROM public.categories
  WHERE slug IN ('kitchen-and-dining', 'cleaning-and-laundry', 'office-supplies')
);

DELETE FROM public.categories
WHERE slug IN ('kitchen-and-dining', 'cleaning-and-laundry', 'office-supplies');

DO $$
DECLARE
  v_electronics UUID;
  v_appliances UUID;
  v_solar UUID;
  v_storage UUID;
BEGIN
  -- 2. Electronics: the merged "Electronics and Home Appliances" root from
  --    030 becomes the dedicated Jumia-style Electronics department.
  SELECT id INTO v_electronics
  FROM public.categories
  WHERE slug IN ('electronics', 'electronics-and-home-appliances')
  ORDER BY CASE WHEN slug = 'electronics' THEN 0 ELSE 1 END
  LIMIT 1;

  IF v_electronics IS NULL THEN
    INSERT INTO public.categories (name, slug, description, parent_id, sort_order)
    VALUES (
      'Electronics',
      'electronics',
      'TVs, audio, wearables, projectors, cameras, smart home and accessories.',
      NULL,
      2
    )
    RETURNING id INTO v_electronics;
  ELSE
    UPDATE public.categories
    SET
      name = 'Electronics',
      slug = 'electronics',
      description = 'TVs, audio, wearables, projectors, cameras, smart home and accessories.',
      parent_id = NULL,
      sort_order = 2
    WHERE id = v_electronics;
  END IF;

  -- Electronics subcategories: Jumia-style groups, keeping existing ids.
  INSERT INTO public.categories (name, slug, description, parent_id, sort_order)
  VALUES
    (
      'Cameras and Photography',
      'cameras-and-photography',
      'Digital cameras, action cameras, camera lenses and photography accessories.',
      v_electronics,
      3
    ),
    (
      'Security and Surveillance',
      'security-and-surveillance',
      'CCTV cameras, video doorbells, smart locks and home security systems.',
      v_electronics,
      4
    )
  ON CONFLICT (slug) DO UPDATE
  SET parent_id = EXCLUDED.parent_id,
      sort_order = EXCLUDED.sort_order;

  -- Keep existing Electronics children ordered under the Electronics root.
  UPDATE public.categories
  SET parent_id = v_electronics,
      sort_order = CASE slug
        WHEN 'audio-and-wearables' THEN 0
        WHEN 'smart-home-and-entertainment' THEN 1
        WHEN 'projectors' THEN 2
        WHEN 'cameras-and-photography' THEN 3
        WHEN 'security-and-surveillance' THEN 4
        WHEN 'accessories-and-connectivity' THEN 5
        ELSE sort_order
      END
  WHERE slug IN (
    'audio-and-wearables',
    'smart-home-and-entertainment',
    'projectors',
    'cameras-and-photography',
    'security-and-surveillance',
    'accessories-and-connectivity'
  );

  -- 3. Appliances: a separate top-level department following the Jumia
  --    Appliances categories (ACs, fridges/freezers, washers/dryers, kitchen
  --    appliances, home appliances, fans).
  INSERT INTO public.categories (name, slug, description, parent_id, sort_order)
  VALUES (
    'Appliances',
    'appliances',
    'Air conditioners, fridges and freezers, washing machines, kitchen and home appliances.',
    NULL,
    3
  )
  ON CONFLICT (slug) DO UPDATE
  SET parent_id = NULL,
      sort_order = 3
  RETURNING id INTO v_appliances;

  -- If the row already existed, RETURNING gives no row; resolve it explicitly.
  IF v_appliances IS NULL THEN
    SELECT id INTO v_appliances FROM public.categories WHERE slug = 'appliances' LIMIT 1;
  END IF;

  INSERT INTO public.categories (name, slug, description, parent_id, sort_order)
  VALUES
    ('Air Conditioners', 'air-conditioners', 'Split, window and portable air conditioners.', v_appliances, 0),
    ('Fridges and Freezers', 'fridges-and-freezers', 'Single door, double door, side-by-side fridges and freezers.', v_appliances, 1),
    ('Washing Machines and Dryers', 'washing-machines-and-dryers', 'Top load, front load washing machines and clothes dryers.', v_appliances, 2),
    ('Kitchen Appliances', 'kitchen-appliances', 'Microwaves, blenders, cookers, ovens, kettles and other kitchen appliances.', v_appliances, 3),
    ('Home Appliances', 'home-appliances', 'Air fryers, irons, water dispensers and everyday home appliances.', v_appliances, 4),
    ('Fans and Cooling', 'fans-and-cooling', 'Standing fans, ceiling fans, rechargeable fans and air coolers.', v_appliances, 5)
  ON CONFLICT (slug) DO UPDATE
  SET parent_id = EXCLUDED.parent_id,
      sort_order = EXCLUDED.sort_order;

  -- 4. Solar and Power: promote the existing Power and Solar Solutions group
  --    (with all its children) to its own top-level category. Keep the slug
  --    so existing product/category links remain valid.
  SELECT id INTO v_solar
  FROM public.categories
  WHERE slug = 'power-and-solar-solutions'
  LIMIT 1;

  IF v_solar IS NOT NULL THEN
    UPDATE public.categories
    SET
      name = 'Solar and Power',
      description = 'Solar panels, inverters, generators, power banks, chargers, stabilizers and UPS.',
      parent_id = NULL,
      sort_order = 4
    WHERE id = v_solar;

    UPDATE public.categories
    SET parent_id = v_solar,
        sort_order = CASE slug
          WHEN 'power-banks-and-chargers' THEN 0
          WHEN 'solar-and-inverters' THEN 1
          WHEN 'generators-and-backup-power' THEN 2
          WHEN 'stabilizers-and-ups' THEN 3
          ELSE sort_order
        END
    WHERE slug IN (
      'power-banks-and-chargers',
      'solar-and-inverters',
      'generators-and-backup-power',
      'stabilizers-and-ups'
    );
  END IF;

  -- 5. Storage, Routers and MiFi: group storage devices, memory cards,
  --    routers and MiFi together as its own top-level category.
  INSERT INTO public.categories (name, slug, description, parent_id, sort_order)
  VALUES (
    'Storage, Routers and MiFi',
    'storage-routers-and-mifi',
    'Storage drives, memory cards, routers, networking and MiFi devices.',
    NULL,
    5
  )
  ON CONFLICT (slug) DO UPDATE
  SET parent_id = NULL,
      sort_order = 5
  RETURNING id INTO v_storage;

  IF v_storage IS NULL THEN
    SELECT id INTO v_storage FROM public.categories WHERE slug = 'storage-routers-and-mifi' LIMIT 1;
  END IF;

  UPDATE public.categories
  SET parent_id = v_storage,
      sort_order = CASE slug
        WHEN 'storage-drives' THEN 0
        WHEN 'memory-cards-and-flash' THEN 1
        WHEN 'routers-and-networking' THEN 2
        ELSE sort_order
      END
  WHERE slug IN ('storage-drives', 'memory-cards-and-flash', 'routers-and-networking');

  INSERT INTO public.categories (name, slug, description, parent_id, sort_order)
  VALUES (
    'MiFi Devices',
    'mifi-devices',
    'MiFi routers, mobile hotspots and portable Wi-Fi devices.',
    v_storage,
    3
  )
  ON CONFLICT (slug) DO UPDATE
  SET parent_id = EXCLUDED.parent_id,
      sort_order = EXCLUDED.sort_order;

  -- 6. Top-level ordering for the remaining roots.
  UPDATE public.categories
  SET parent_id = NULL,
      sort_order = CASE slug
        WHEN 'phones-and-tablets' THEN 0
        WHEN 'laptops' THEN 1
        WHEN 'electronics' THEN 2
        WHEN 'appliances' THEN 3
        WHEN 'power-and-solar-solutions' THEN 4
        WHEN 'storage-routers-and-mifi' THEN 5
        ELSE sort_order
      END
  WHERE slug IN (
    'phones-and-tablets',
    'laptops',
    'electronics',
    'appliances',
    'power-and-solar-solutions',
    'storage-routers-and-mifi'
  );
END $$;
