-- 034: Uniform product-artwork thumbnails for every storefront category.
--
-- Every category (top-level and subcategory) gets a 16:7 designed category
-- thumbnail on the shared plum studio backdrop with product renders for that
-- category. The artwork is stored in the media-library bucket under
-- storefront/category-thumb-<slug>.jpg.
-- Safe to run more than once.

UPDATE public.categories AS c
SET image_url = v.image_url
FROM (VALUES
  ('accessories-and-connectivity', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-accessories-and-connectivity.jpg'),
  ('air-conditioners', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-air-conditioners.jpg'),
  ('appliances', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-appliances.jpg'),
  ('audio-and-wearables', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-audio-and-wearables.jpg'),
  ('cables-and-adapters', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-cables-and-adapters.jpg'),
  ('cameras-and-photography', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-cameras-and-photography.jpg'),
  ('computer-accessories', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-computer-accessories.jpg'),
  ('electronics', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-electronics.jpg'),
  ('everyday-gadgets', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-everyday-gadgets.jpg'),
  ('fans-and-cooling', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-fans-and-cooling.jpg'),
  ('fridges-and-freezers', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-fridges-and-freezers.jpg'),
  ('gaming-and-streaming', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-gaming-and-streaming.jpg'),
  ('generators-and-backup-power', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-generators-and-backup-power.jpg'),
  ('headphones-and-earbuds', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-headphones-and-earbuds.jpg'),
  ('home-appliances', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-home-appliances.jpg'),
  ('kitchen-appliances', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-kitchen-appliances.jpg'),
  ('laptop-computers', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-laptop-computers.jpg'),
  ('laptops', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-laptops.jpg'),
  ('memory-cards-and-flash', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-memory-cards-and-flash.jpg'),
  ('mifi-devices', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-mifi-devices.jpg'),
  ('phone-accessories', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-phone-accessories.jpg'),
  ('phones-and-tablets', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-phones-and-tablets.jpg'),
  ('power-and-solar-solutions', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-power-and-solar-solutions.jpg'),
  ('power-banks-and-chargers', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-power-banks-and-chargers.jpg'),
  ('projectors', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-projectors.jpg'),
  ('routers-and-networking', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-routers-and-networking.jpg'),
  ('security-and-surveillance', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-security-and-surveillance.jpg'),
  ('smart-home-and-entertainment', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-smart-home-and-entertainment.jpg'),
  ('smart-home', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-smart-home.jpg'),
  ('smartphones', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-smartphones.jpg'),
  ('smartwatches-and-wearables', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-smartwatches-and-wearables.jpg'),
  ('solar-and-inverters', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-solar-and-inverters.jpg'),
  ('speakers', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-speakers.jpg'),
  ('stabilizers-and-ups', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-stabilizers-and-ups.jpg'),
  ('storage-drives', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-storage-drives.jpg'),
  ('storage-routers-and-mifi', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-storage-routers-and-mifi.jpg'),
  ('tablets', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-tablets.jpg'),
  ('tvs-and-home-theatre', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-tvs-and-home-theatre.jpg'),
  ('washing-machines-and-dryers', 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-washing-machines-and-dryers.jpg')
) AS v(slug, image_url)
WHERE c.slug = v.slug;
