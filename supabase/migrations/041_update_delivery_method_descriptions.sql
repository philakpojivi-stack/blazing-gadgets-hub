-- ============================================================================
-- MIGRATION 041: UPDATE CUSTOMER-VISIBLE DELIVERY METHOD DESCRIPTIONS
-- ============================================================================
-- Remove the obsolete first-kg / per-kg wording from shipping_methods rows so
-- checkout only shows the route summary and confirms the final fee at checkout.
-- Safe to run more than once.

UPDATE public.shipping_methods
SET description = trim(regexp_replace(description, '\s*Base fee covers.*$', '', 'i')) ||
  ' Final delivery fee is confirmed at checkout based on your delivery location and items.'
WHERE description ~* 'Base fee covers|per\s*kg|/\s*kg';
