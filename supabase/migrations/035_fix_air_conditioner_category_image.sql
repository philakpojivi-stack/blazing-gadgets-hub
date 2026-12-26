-- 035: Replace the air-conditioner category artwork with AC-only products.
--
-- The earlier thumbnail showed a stabilizer/inverter-looking box and a fan,
-- which made the Air Conditioners category look like power/inverter gear.
-- The new artwork shows a window AC, a split AC and a portable AC only.
-- Safe to run more than once.

UPDATE public.categories
SET image_url = 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-thumb-air-conditioners-v3.jpg'
WHERE slug = 'air-conditioners';
