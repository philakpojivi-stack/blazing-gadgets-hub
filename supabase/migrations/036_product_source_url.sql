-- ============================================================================
-- MIGRATION 036: PRODUCT SOURCE URL
-- ============================================================================
-- Original store/marketplace listing URL for imported products (Jumia,
-- Airtel eShop, MTN eShop, etc.). Used as a reference in inventory and
-- catalogue exports; never shown on the storefront.

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS source_url TEXT;

COMMENT ON COLUMN public.products.source_url IS 'Original store/marketplace listing URL for imported products.';
