-- 015: Admin-only product cost prices and per-order-item cost snapshots.
-- Cost prices are kept in separate tables so they are never exposed by the
-- public storefront product queries. Admin profit reporting reads these tables.

CREATE TABLE IF NOT EXISTS public.product_costs (
  product_id UUID PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
  cost_price NUMERIC(12,2) NOT NULL CHECK (cost_price >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_item_costs (
  order_item_id UUID PRIMARY KEY REFERENCES public.order_items(id) ON DELETE CASCADE,
  cost_price NUMERIC(12,2) NOT NULL CHECK (cost_price >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.product_costs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_item_costs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read product costs" ON public.product_costs;
CREATE POLICY "Admins read product costs"
  ON public.product_costs FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins insert product costs" ON public.product_costs;
CREATE POLICY "Admins insert product costs"
  ON public.product_costs FOR INSERT
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins update product costs" ON public.product_costs;
CREATE POLICY "Admins update product costs"
  ON public.product_costs FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins delete product costs" ON public.product_costs;
CREATE POLICY "Admins delete product costs"
  ON public.product_costs FOR DELETE
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins read order item costs" ON public.order_item_costs;
CREATE POLICY "Admins read order item costs"
  ON public.order_item_costs FOR SELECT
  USING (public.is_admin());

REVOKE ALL ON public.product_costs FROM anon;
REVOKE ALL ON public.order_item_costs FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_costs TO authenticated;
GRANT SELECT ON public.order_item_costs TO authenticated;
GRANT ALL ON public.product_costs TO service_role;
GRANT ALL ON public.order_item_costs TO service_role;

COMMENT ON TABLE public.product_costs IS 'Admin-only cost price per product, used for profit calculations.';
COMMENT ON TABLE public.order_item_costs IS 'Cost price snapshot per order item at checkout for accurate profit reporting.';

NOTIFY pgrst, 'reload schema';
