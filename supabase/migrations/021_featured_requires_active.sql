-- ============================================================================
-- MIGRATION 021: FEATURED PRODUCTS MUST BE PUBLISHED (ACTIVE)
-- ============================================================================

-- Clean up any legacy rows before enforcing the invariant.
UPDATE public.products
SET is_featured = FALSE
WHERE is_featured = TRUE
  AND status <> 'active';

-- Any write that moves a product out of active status automatically removes
-- its Featured flag, so drafts/unpublished products can never appear as Featured.
CREATE OR REPLACE FUNCTION public.enforce_featured_product_is_active()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status <> 'active' THEN
    NEW.is_featured := FALSE;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_products_featured_requires_active ON public.products;

CREATE TRIGGER trg_products_featured_requires_active
BEFORE INSERT OR UPDATE ON public.products
FOR EACH ROW
EXECUTE FUNCTION public.enforce_featured_product_is_active();

ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS products_featured_must_be_active;

ALTER TABLE public.products
  ADD CONSTRAINT products_featured_must_be_active
  CHECK (NOT is_featured OR status = 'active');
