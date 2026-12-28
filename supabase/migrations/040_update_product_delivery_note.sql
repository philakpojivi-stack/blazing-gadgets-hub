-- ============================================================================
-- MIGRATION 040: SYNC PRODUCT PAGE DELIVERY NOTE WITH CURRENT LAGOS RATE
-- ============================================================================
-- The live product page content override still showed the old ₦2,500 Lagos
-- starting delivery fee. Align it with the current base route rate (₦2,000).
-- Safe to run more than once.

UPDATE public.page_content
SET content = jsonb_set(content, '{deliveryNote}', to_jsonb('Door delivery from ' || chr(8358) || '2,000'::text), true),
    updated_at = now()
WHERE slug = 'product'
  AND content ? 'deliveryNote';
