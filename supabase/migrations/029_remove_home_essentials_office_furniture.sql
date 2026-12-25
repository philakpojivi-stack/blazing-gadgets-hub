-- 029: Remove the "Home Essentials" and "Office Equipment and Furniture"
-- categories from the storefront. Safe to run more than once.
--
-- Any product that still pointed at one of these categories is unassigned
-- first so the delete cannot fail on a foreign key.

UPDATE public.products
SET category_id = NULL
WHERE category_id IN (
  SELECT id FROM public.categories
  WHERE slug IN ('home-essentials', 'office-equipment-and-furniture')
);

DELETE FROM public.categories
WHERE slug IN ('home-essentials', 'office-equipment-and-furniture');
