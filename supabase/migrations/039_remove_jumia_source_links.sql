-- ============================================================================
-- MIGRATION 039: REMOVE LEGACY MARKETPLACE REFERENCES FROM PRODUCT DATA
-- ============================================================================
-- Product source links are internal admin references only. Clear legacy
-- marketplace URLs and tags so the stored catalogue contains no Jumia
-- references. Storefront payloads also strip source_url in application code.
-- Safe to run more than once.

UPDATE public.products
SET source_url = NULL
WHERE source_url ILIKE '%jumia.%'
   OR source_url ILIKE '%jumia.com%';

UPDATE public.products
SET tags = array_remove(tags, 'jumia')
WHERE 'jumia' = ANY(tags);
