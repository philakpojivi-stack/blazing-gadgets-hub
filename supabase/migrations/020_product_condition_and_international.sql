-- ============================================================================
-- MIGRATION 020: PRODUCT CONDITION (NEW / USED / REFURBISHED) & GLOBAL SHIPPING
-- ============================================================================

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS condition TEXT NOT NULL DEFAULT 'new'
    CHECK (condition IN ('new', 'used', 'refurbished')),
  ADD COLUMN IF NOT EXISTS is_international BOOLEAN NOT NULL DEFAULT FALSE;
