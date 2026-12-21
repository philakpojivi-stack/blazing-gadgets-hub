-- ============================================================================
-- 004 — STOREFRONT PAGE CONTENT (EDITABLE FROM ADMIN DASHBOARD)
-- ============================================================================
-- Target: Account Project (`ohylryrmyvzcevtthwsn`).
--
-- Stores editable content for storefront pages as JSONB keyed by slug:
--   home        — homepage section headings, trust badges, newsletter copy
--   about       — About page copy, image, values
--   faq         — FAQ heading and questions/answers
--   contact     — Contact page heading/intro (contact details live in site_settings)
--   policies    — shipping / returns / privacy / terms policy pages
--   navigation  — header navigation links
--
-- Storefront reads published rows publicly. Only admins can write.
-- If a slug has no row yet, the storefront falls back to its built-in defaults.
-- This migration is idempotent and safe to re-run.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.page_content (
  id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL DEFAULT '',
  content JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE public.page_content IS
  'Editable storefront page content managed from Admin → Storefront Editor.';
COMMENT ON COLUMN public.page_content.slug IS
  'Page identifier: home, about, faq, contact, policies, navigation.';
COMMENT ON COLUMN public.page_content.content IS
  'JSON content for the page. Missing keys fall back to storefront defaults.';

CREATE INDEX IF NOT EXISTS idx_page_content_slug ON public.page_content(slug);

DROP TRIGGER IF EXISTS update_page_content_updated_at ON public.page_content;
CREATE TRIGGER update_page_content_updated_at
  BEFORE UPDATE ON public.page_content
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.page_content ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.page_content FROM anon, authenticated;
GRANT SELECT ON TABLE public.page_content TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.page_content TO authenticated;
GRANT ALL ON TABLE public.page_content TO service_role;

DROP POLICY IF EXISTS "Public read published page content" ON public.page_content;
CREATE POLICY "Public read published page content" ON public.page_content
  FOR SELECT
  TO anon, authenticated
  USING (is_published OR public.is_admin());

DROP POLICY IF EXISTS "Admin write page content" ON public.page_content;
CREATE POLICY "Admin write page content" ON public.page_content
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
