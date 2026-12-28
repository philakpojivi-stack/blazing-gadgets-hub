-- ============================================================================
-- MIGRATION 021: CLEAN UP QA REMNANTS (FROM LIVE CONVERSION AUDIT)
-- ============================================================================

-- 1. Disable test coupon QATEST10
UPDATE public.coupons
SET is_active = FALSE
WHERE UPPER(code) = 'QATEST10';

-- 2. Clear temporary QA Google Search Console verification string
UPDATE public.seo_settings
SET search_console_meta = NULL
WHERE search_console_meta = 'qa-temp-verification';

-- 3. Clear QA Test Bank details so Bank Transfer stays hidden until real details are set
UPDATE public.site_settings
SET
  bank_name = NULL,
  bank_account_name = NULL,
  bank_account_number = NULL
WHERE bank_name ILIKE '%QA Test%' OR bank_account_number = '0123456789';

-- 4. Replace any old 10% upfront announcement bar text in site_settings
UPDATE public.site_settings
SET announcement_bar_text = 'Smart tech for everyday life — nationwide delivery from Lagos across all 36 states & FCT'
WHERE announcement_bar_text ILIKE '%10%';
