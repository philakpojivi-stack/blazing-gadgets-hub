-- 016: Category banner images for the storefront /categories page.
-- Images are 1200x525 (16:7) JPEGs stored in the public media-library bucket
-- under storefront/. Each update is scoped to top-level categories by slug.

UPDATE public.categories
SET image_url = 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-computing.jpg'
WHERE slug = 'computing' AND parent_id IS NULL;

UPDATE public.categories
SET image_url = 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-phones-and-tablets.jpg'
WHERE slug = 'phones-and-tablets' AND parent_id IS NULL;

UPDATE public.categories
SET image_url = 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-power-and-solar-solutions.jpg'
WHERE slug = 'power-and-solar-solutions' AND parent_id IS NULL;

UPDATE public.categories
SET image_url = 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-accessories-and-connectivity.jpg'
WHERE slug = 'accessories-and-connectivity' AND parent_id IS NULL;

UPDATE public.categories
SET image_url = 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-audio-and-wearables.jpg'
WHERE slug = 'audio-and-wearables' AND parent_id IS NULL;

UPDATE public.categories
SET image_url = 'https://ohylryrmyvzcevtthwsn.supabase.co/storage/v1/object/public/media-library/storefront/category-smart-home-and-entertainment.jpg'
WHERE slug = 'smart-home-and-entertainment' AND parent_id IS NULL;
