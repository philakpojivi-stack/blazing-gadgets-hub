-- ============================================================================
-- 003 — ADMIN ALLOWLIST (MANAGED FROM SUPABASE TABLE EDITOR)
-- ============================================================================
-- Target: standalone Account Project (`ohylryrmyvzcevtthwsn`), where
-- `profiles.id = auth.users.id`.
--
-- What this does:
--   1. Creates `public.admin_allowlist`. In Supabase Table Editor, insert a row
--      with the admin's `email` (required) and `full_name` (optional). That
--      email becomes an admin and is the only kind of email that can create
--      an admin account without an existing admin signed in.
--   2. Keeps `profiles.role` in sync:
--        - Inserting/updating an allowlist row promotes matching profiles.
--        - Deleting a row (or changing its email) demotes the old email.
--        - New signups whose email is in the allowlist are created as admin.
--   3. Prevents non-admin users from changing profiles.role themselves.
--   4. Locks down `admin_allowlist` so only admins can read it and only the
--      service role / SQL editor (Table Editor) can write it.
--
-- This migration is idempotent and safe to re-run.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Admin allowlist table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_allowlist (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT NOT NULL UNIQUE,
  full_name TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT admin_allowlist_email_valid
    CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);

COMMENT ON TABLE public.admin_allowlist IS
  'Emails allowed to be admins of this site. Insert email + full_name in Supabase Table Editor; matching profiles are promoted to admin automatically. Delete a row to revoke admin access.';
COMMENT ON COLUMN public.admin_allowlist.email IS
  'Admin email address. Normalized to lowercase automatically. Must match the email used to sign in.';
COMMENT ON COLUMN public.admin_allowlist.full_name IS
  'Display name applied to the admin profile (optional).';

-- Normalize email/full_name before constraints and sync triggers run.
CREATE OR REPLACE FUNCTION public.normalize_admin_allowlist()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.email := lower(btrim(COALESCE(NEW.email, '')));
  NEW.full_name := NULLIF(btrim(COALESCE(NEW.full_name, '')), '');
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS normalize_admin_allowlist ON public.admin_allowlist;
CREATE TRIGGER normalize_admin_allowlist
  BEFORE INSERT OR UPDATE ON public.admin_allowlist
  FOR EACH ROW EXECUTE FUNCTION public.normalize_admin_allowlist();

-- ----------------------------------------------------------------------------
-- 2. RLS / permissions: admins may read; writes only via service role/SQL
-- ----------------------------------------------------------------------------
ALTER TABLE public.admin_allowlist ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.admin_allowlist FROM anon, authenticated;
GRANT SELECT ON TABLE public.admin_allowlist TO authenticated;
GRANT ALL ON TABLE public.admin_allowlist TO service_role;

DROP POLICY IF EXISTS "Admins can view admin allowlist" ON public.admin_allowlist;
CREATE POLICY "Admins can view admin allowlist" ON public.admin_allowlist
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- ----------------------------------------------------------------------------
-- 3. Prevent non-admin users from changing profiles.role themselves
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_profile_role()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Service role, SQL editor, and security-definer triggers run without a JWT.
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.role = 'admin'::public.user_role AND NOT public.is_admin() THEN
      NEW.role := 'customer'::public.user_role;
    END IF;
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.role IS DISTINCT FROM OLD.role AND NOT public.is_admin() THEN
      NEW.role := OLD.role;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_profile_role ON public.profiles;
CREATE TRIGGER guard_profile_role
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_role();

-- ----------------------------------------------------------------------------
-- 4. New auth users inherit admin role when their email is allowlisted
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email TEXT := lower(btrim(COALESCE(NEW.email, '')));
  v_allow_full_name TEXT;
  v_role public.user_role := 'customer'::public.user_role;
  v_full_name TEXT;
BEGIN
  SELECT full_name
    INTO v_allow_full_name
    FROM public.admin_allowlist
   WHERE email = v_email
   LIMIT 1;

  IF FOUND THEN
    v_role := 'admin'::public.user_role;
  END IF;

  v_full_name := COALESCE(
    NULLIF(NEW.raw_user_meta_data->>'full_name', ''),
    NULLIF(NEW.raw_user_meta_data->>'name', ''),
    v_allow_full_name,
    ''
  );

  INSERT INTO public.profiles (id, email, full_name, avatar_url, role)
  VALUES (
    NEW.id,
    v_email,
    v_full_name,
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', ''),
    v_role
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 5. Keep profiles.role in sync with admin_allowlist
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sync_admin_allowlist()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE public.profiles
       SET role = 'customer'::public.user_role
     WHERE lower(email) = OLD.email
       AND role = 'admin'::public.user_role
       AND NOT EXISTS (
         SELECT 1 FROM public.admin_allowlist WHERE email = OLD.email
       );
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.email IS DISTINCT FROM NEW.email THEN
    UPDATE public.profiles
       SET role = 'customer'::public.user_role
     WHERE lower(email) = OLD.email
       AND role = 'admin'::public.user_role
       AND NOT EXISTS (
         SELECT 1 FROM public.admin_allowlist WHERE email = OLD.email
       );
  END IF;

  UPDATE public.profiles
     SET role = 'admin'::public.user_role,
         full_name = COALESCE(NULLIF(NEW.full_name, ''), full_name)
   WHERE lower(email) = NEW.email
     AND (
       role IS DISTINCT FROM 'admin'::public.user_role
       OR (NULLIF(NEW.full_name, '') IS NOT NULL AND full_name IS DISTINCT FROM NEW.full_name)
     );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_admin_allowlist ON public.admin_allowlist;
CREATE TRIGGER sync_admin_allowlist
  AFTER INSERT OR UPDATE OR DELETE ON public.admin_allowlist
  FOR EACH ROW EXECUTE FUNCTION public.sync_admin_allowlist();

-- ----------------------------------------------------------------------------
-- 6. Reconcile existing data with the allowlist as the source of truth
-- ----------------------------------------------------------------------------
UPDATE public.profiles p
   SET role = 'admin'::public.user_role,
       full_name = COALESCE(NULLIF(a.full_name, ''), p.full_name)
  FROM public.admin_allowlist a
 WHERE lower(p.email) = a.email
   AND (
     p.role IS DISTINCT FROM 'admin'::public.user_role
     OR (NULLIF(a.full_name, '') IS NOT NULL AND p.full_name IS DISTINCT FROM a.full_name)
   );

UPDATE public.profiles p
   SET role = 'customer'::public.user_role
 WHERE p.role = 'admin'::public.user_role
   AND NOT EXISTS (
     SELECT 1 FROM public.admin_allowlist a WHERE a.email = lower(p.email)
   );
