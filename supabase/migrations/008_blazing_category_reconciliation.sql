-- 008: Reconcile the six primary storefront categories with the
-- Blazing Gadgets Hub category structure and re-parent subcategories.
-- Safe to run more than once.

-- 1. Rename / re-slug the six top-level categories.
UPDATE public.categories
SET name = 'Computers and Laptops', slug = 'computers-and-laptops', sort_order = 0,
    description = 'Laptops, desktops, monitors and computer accessories for study, work and business.'
WHERE slug = 'laptops-and-computers';

UPDATE public.categories
SET name = 'Phones and Tablets', slug = 'phones-and-tablets', sort_order = 1,
    description = 'Smartphones, tablets and mobile accessories for everyday connection.'
WHERE slug = 'smartphones-and-mobile-devices';

UPDATE public.categories
SET name = 'Power and Solar Solutions', slug = 'power-and-solar-solutions', sort_order = 2,
    description = 'Power banks, chargers, solar, inverters and backup power options for Nigerian homes and workplaces.'
WHERE slug = 'power-and-energy-solutions';

UPDATE public.categories
SET name = 'Accessories and Connectivity', slug = 'accessories-and-connectivity', sort_order = 3,
    description = 'Cables, adapters, hubs, storage, networking and everyday tech accessories.'
WHERE slug = 'smart-gadgets-and-accessories';

UPDATE public.categories
SET name = 'Audio and Wearables', slug = 'audio-and-wearables', sort_order = 4,
    description = 'Speakers, headphones, earbuds, smartwatches and wearable technology.'
WHERE slug = 'audio-and-entertainment';

UPDATE public.categories
SET name = 'Smart Home and Entertainment', slug = 'smart-home-and-entertainment', sort_order = 5,
    description = 'Smart home devices, TVs, home theatre, gaming and streaming essentials.'
WHERE slug = 'storage-and-networking';

-- 2. Re-parent subcategories under the correct primary category.
DO $$
DECLARE
  v_audio UUID;
  v_smart_home UUID;
BEGIN
  SELECT id INTO v_audio FROM public.categories WHERE slug = 'audio-and-wearables' AND parent_id IS NULL;
  SELECT id INTO v_smart_home FROM public.categories WHERE slug = 'smart-home-and-entertainment' AND parent_id IS NULL;

  IF v_audio IS NOT NULL THEN
    UPDATE public.categories
    SET parent_id = v_audio, sort_order = 2
    WHERE slug = 'smartwatches-and-wearables';
  END IF;

  IF v_smart_home IS NOT NULL THEN
    UPDATE public.categories SET parent_id = v_smart_home, sort_order = 0 WHERE slug = 'smart-home';
    UPDATE public.categories SET parent_id = v_smart_home, sort_order = 1 WHERE slug = 'tvs-and-home-theatre';
    UPDATE public.categories SET parent_id = v_smart_home, sort_order = 2 WHERE slug = 'gaming-and-streaming';
  END IF;
END $$;

-- 3. Make sure useful subcategories exist under the new structure.
DO $$
DECLARE
  v_computers UUID;
  v_phones UUID;
  v_power UUID;
  v_accessories UUID;
  v_audio UUID;
  v_smart_home UUID;
BEGIN
  SELECT id INTO v_computers FROM public.categories WHERE slug = 'computers-and-laptops' AND parent_id IS NULL;
  SELECT id INTO v_phones FROM public.categories WHERE slug = 'phones-and-tablets' AND parent_id IS NULL;
  SELECT id INTO v_power FROM public.categories WHERE slug = 'power-and-solar-solutions' AND parent_id IS NULL;
  SELECT id INTO v_accessories FROM public.categories WHERE slug = 'accessories-and-connectivity' AND parent_id IS NULL;
  SELECT id INTO v_audio FROM public.categories WHERE slug = 'audio-and-wearables' AND parent_id IS NULL;
  SELECT id INTO v_smart_home FROM public.categories WHERE slug = 'smart-home-and-entertainment' AND parent_id IS NULL;

  -- Computers and Laptops
  IF v_computers IS NOT NULL THEN
    INSERT INTO public.categories (name, slug, description, parent_id, sort_order)
    VALUES
      ('Laptops', 'laptops', 'Notebooks for study, remote work, business and everyday use.', v_computers, 0),
      ('Desktops and Monitors', 'desktops-and-monitors', 'Desktop computers, monitors and workstations.', v_computers, 1),
      ('Computer Accessories', 'computer-accessories', 'Keyboards, mice, webcams, stands and computer accessories.', v_computers, 2)
    ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name = EXCLUDED.name;
  END IF;

  -- Phones and Tablets
  IF v_phones IS NOT NULL THEN
    INSERT INTO public.categories (name, slug, description, parent_id, sort_order)
    VALUES
      ('Smartphones', 'smartphones', 'Smartphones for communication, work and everyday life.', v_phones, 0),
      ('Tablets', 'tablets', 'Tablets for study, entertainment and mobile productivity.', v_phones, 1),
      ('Phone Accessories', 'phone-accessories', 'Cases, screen protectors, cables and phone accessories.', v_phones, 2)
    ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name = EXCLUDED.name;
  END IF;

  -- Power and Solar Solutions
  IF v_power IS NOT NULL THEN
    INSERT INTO public.categories (name, slug, description, parent_id, sort_order)
    VALUES
      ('Power Banks and Chargers', 'power-banks-and-chargers', 'Portable power banks, chargers and charging accessories.', v_power, 0),
      ('Solar and Inverters', 'solar-and-inverters', 'Solar panels, inverters and batteries for backup power.', v_power, 1),
      ('Generators and Backup Power', 'generators-and-backup-power', 'Generators and backup power equipment.', v_power, 2),
      ('Stabilizers and UPS', 'stabilizers-and-ups', 'Voltage stabilizers, UPS units and surge protection.', v_power, 3)
    ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name = EXCLUDED.name;
  END IF;

  -- Accessories and Connectivity
  IF v_accessories IS NOT NULL THEN
    INSERT INTO public.categories (name, slug, description, parent_id, sort_order)
    VALUES
      ('Cables and Adapters', 'cables-and-adapters', 'Charging cables, audio cables, adapters and converters.', v_accessories, 0),
      ('Hubs and Docking', 'hubs-and-docking', 'USB hubs, docking stations and port expanders.', v_accessories, 1),
      ('Storage Drives', 'storage-drives', 'External drives, SSDs and storage expansion.', v_accessories, 2),
      ('Memory Cards and Flash', 'memory-cards-and-flash', 'Memory cards, flash drives and card readers.', v_accessories, 3),
      ('Routers and Networking', 'routers-and-networking', 'Routers, modems, Wi-Fi extenders and networking accessories.', v_accessories, 4),
      ('Everyday Gadgets', 'everyday-gadgets', 'Practical gadgets and accessories for everyday life.', v_accessories, 5)
    ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name = EXCLUDED.name;
  END IF;

  -- Audio and Wearables
  IF v_audio IS NOT NULL THEN
    INSERT INTO public.categories (name, slug, description, parent_id, sort_order)
    VALUES
      ('Headphones and Earbuds', 'headphones-and-earbuds', 'Over-ear headphones, earbuds and audio accessories.', v_audio, 0),
      ('Speakers', 'speakers', 'Bluetooth and home speakers for music and events.', v_audio, 1),
      ('Smartwatches and Wearables', 'smartwatches-and-wearables', 'Smartwatches, fitness bands and wearable devices.', v_audio, 2)
    ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name = EXCLUDED.name;
  END IF;

  -- Smart Home and Entertainment
  IF v_smart_home IS NOT NULL THEN
    INSERT INTO public.categories (name, slug, description, parent_id, sort_order)
    VALUES
      ('Smart Home', 'smart-home', 'Smart lighting, plugs, security and connected home devices.', v_smart_home, 0),
      ('TVs and Home Theatre', 'tvs-and-home-theatre', 'Televisions, soundbars and home theatre equipment.', v_smart_home, 1),
      ('Gaming and Streaming', 'gaming-and-streaming', 'Gaming consoles, accessories and streaming devices.', v_smart_home, 2)
    ON CONFLICT (slug) DO UPDATE SET parent_id = EXCLUDED.parent_id, name = EXCLUDED.name;
  END IF;
END $$;

-- 4. Keep the storefront category ordering predictable.
UPDATE public.categories
SET sort_order = CASE slug
  WHEN 'computers-and-laptops' THEN 0
  WHEN 'phones-and-tablets' THEN 1
  WHEN 'power-and-solar-solutions' THEN 2
  WHEN 'accessories-and-connectivity' THEN 3
  WHEN 'audio-and-wearables' THEN 4
  WHEN 'smart-home-and-entertainment' THEN 5
  ELSE sort_order
END
WHERE parent_id IS NULL
  AND slug IN (
    'computers-and-laptops',
    'phones-and-tablets',
    'power-and-solar-solutions',
    'accessories-and-connectivity',
    'audio-and-wearables',
    'smart-home-and-entertainment'
  );
