-- ============================================================================
-- MIGRATION 019: PRODUCT WALKTHROUGH VIDEO URL
-- ============================================================================

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS video_url TEXT;
