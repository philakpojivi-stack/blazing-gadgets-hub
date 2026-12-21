-- ============================================================================
-- 002 — FIX SHARED `profiles` SCHEMA / SIGNUP TRIGGER / ADMIN ACCESS
-- ============================================================================
-- Run this in the Supabase SQL Editor on the shared project
-- (ueqapxqnatwsrscwboot).
--
-- Background:
--   This Supabase project is also used by the WACRM app. Its `profiles`
--   table already existed with columns (user_id, account_id, account_role,
--   ...), so `001_initial_schema.sql` skipped creating `profiles` and then
--   overwrote `handle_new_user()` with a version that does not match the
--   existing table. That caused "Database error creating new user" on every
--   signup.
--
-- This migration is idempotent and:
--   1. Adds the Ecommerce-only columns (phone, admin_notes) to profiles.
--   2. Fixes is_admin() to look up profiles.user_id = auth.uid().
--   3. Restores a signup trigger compatible with the shared profiles/accounts
--      schema (creates a personal account + profile for each new auth user).
--   4. Protects the store-admin `role` column from self-escalation.
--   5. Repairs the profiles RLS policies used by the Ecommerce app.
--   6. Re-points Ecommerce tables (addresses, orders, order_timeline, reviews,
--      wishlist, media) from profiles(id) to auth.users(id), matching how the
--      app stores auth user ids.
--   7. Promotes the existing pre-fix profile(s) to store admin so the owner
--      can sign in at /admin/login. New signups get role = 'customer'.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Ecommerce columns on the shared profiles table
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS admin_notes TEXT;

-- role is the legacy text column on the shared table (unused by WACRM).
-- Use it as the store admin flag.
ALTER TABLE public.profiles ALTER COLUMN role SET DEFAULT 'customer';

-- ----------------------------------------------------------------------------
-- 2. is_admin() must match the shared schema (profiles.user_id = auth.uid())
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE user_id = auth.uid()
      AND role = 'admin'
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, anon;

-- ----------------------------------------------------------------------------
-- 3. Restore signup trigger compatible with the shared profiles + accounts
--    schema. Every new auth user gets a personal account and an owner profile.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name TEXT;
  v_account_id UUID;
BEGIN
  v_full_name := COALESCE(
    NULLIF(NEW.raw_user_meta_data->>'full_name', ''),
    NULLIF(NEW.raw_user_meta_data->>'name', ''),
    ''
  );

  INSERT INTO public.accounts (name, owner_user_id)
  VALUES (COALESCE(NULLIF(v_full_name, ''), NEW.email, 'My account'), NEW.id)
  RETURNING id INTO v_account_id;

  INSERT INTO public.profiles (
    user_id,
    full_name,
    email,
    avatar_url,
    phone,
    account_id,
    account_role,
    role
  )
  VALUES (
    NEW.id,
    v_full_name,
    COALESCE(NEW.email, ''),
    NULLIF(NEW.raw_user_meta_data->>'avatar_url', ''),
    NULLIF(NEW.raw_user_meta_data->>'phone', ''),
    v_account_id,
    'owner',
    'customer'
  );

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Failed to bootstrap profile for user %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$;

ALTER FUNCTION public.handle_new_user() OWNER TO postgres;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 4. Prevent non-admin users from changing profiles.role themselves
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_profile_role()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
      NEW.role := OLD.role;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

ALTER FUNCTION public.guard_profile_role() OWNER TO postgres;

DROP TRIGGER IF EXISTS guard_profile_role ON public.profiles;
CREATE TRIGGER guard_profile_role
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_role();

-- ----------------------------------------------------------------------------
-- 5. Repair profiles RLS policies from 001 (they compared auth.uid() = id)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE
  USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Admins can manage profiles" ON public.profiles;
CREATE POLICY "Admins can manage profiles" ON public.profiles
  FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ----------------------------------------------------------------------------
-- 6. Re-point Ecommerce FKs from profiles(id) to auth.users(id)
--    (the app stores auth.uid() in these user_id / created_by / uploaded_by
--    columns, and all Ecommerce RLS policies compare auth.uid() = user_id).
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_tables TEXT[] := ARRAY[
    'addresses',
    'orders',
    'order_timeline',
    'reviews',
    'wishlist',
    'media'
  ];
  v_cols TEXT[] := ARRAY[
    'user_id',
    'user_id',
    'created_by',
    'user_id',
    'user_id',
    'uploaded_by'
  ];
  v_on_delete TEXT[] := ARRAY[
    'CASCADE',
    'SET NULL',
    'SET NULL',
    'CASCADE',
    'CASCADE',
    'SET NULL'
  ];
  i INT;
  v_table TEXT;
  v_col TEXT;
  v_on_delete_clause TEXT;
  r RECORD;
  v_has_auth_fk BOOLEAN;
BEGIN
  FOR i IN 1..array_length(v_tables, 1) LOOP
    v_table := v_tables[i];
    v_col := v_cols[i];
    v_on_delete_clause := v_on_delete[i];

    -- Convert any rows that stored profiles.id into auth user id values.
    EXECUTE format(
      'UPDATE public.%I AS t
         SET %I = p.user_id
        FROM public.profiles AS p
       WHERE t.%I = p.id
         AND p.id <> p.user_id',
      v_table, v_col, v_col
    );

    -- Drop any existing FK from this column to public.profiles.
    FOR r IN
      SELECT c.conname
      FROM pg_constraint c
      JOIN pg_class rel ON rel.oid = c.conrelid
      JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
      JOIN pg_class refrel ON refrel.oid = c.confrelid
      JOIN pg_namespace refnsp ON refnsp.oid = refrel.relnamespace
      JOIN pg_attribute att
        ON att.attrelid = rel.oid AND att.attnum = ANY (c.conkey)
      WHERE c.contype = 'f'
        AND nsp.nspname = 'public'
        AND rel.relname = v_table
        AND refnsp.nspname = 'public'
        AND refrel.relname = 'profiles'
        AND att.attname = v_col
        AND array_length(c.conkey, 1) = 1
    LOOP
      EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT %I', v_table, r.conname);
    END LOOP;

    -- Add the auth.users FK if it does not already exist.
    SELECT EXISTS (
      SELECT 1
      FROM pg_constraint c
      JOIN pg_class rel ON rel.oid = c.conrelid
      JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
      JOIN pg_class refrel ON refrel.oid = c.confrelid
      JOIN pg_namespace refnsp ON refnsp.oid = refrel.relnamespace
      JOIN pg_attribute att
        ON att.attrelid = rel.oid AND att.attnum = ANY (c.conkey)
      WHERE c.contype = 'f'
        AND nsp.nspname = 'public'
        AND rel.relname = v_table
        AND refnsp.nspname = 'auth'
        AND refrel.relname = 'users'
        AND att.attname = v_col
        AND array_length(c.conkey, 1) = 1
    ) INTO v_has_auth_fk;

    IF NOT v_has_auth_fk THEN
      EXECUTE format(
        'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES auth.users(id) ON DELETE %s',
        v_table,
        v_table || '_' || v_col || '_auth_fkey',
        v_col,
        v_on_delete_clause
      );
    END IF;
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 7. Promote existing WACRM account owner(s) to store admin so the owner can
--    sign in at /admin/login. New signups get role = 'customer'.
-- ----------------------------------------------------------------------------
UPDATE public.profiles
SET role = 'admin'
WHERE account_role = 'owner'
  AND (role IS NULL OR role IN ('user', 'owner', ''));
