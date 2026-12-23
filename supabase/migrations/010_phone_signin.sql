-- ============================================================================
-- 010 · Phone-number based sign-in
-- Lets a shopper sign in with the phone number saved on their profile,
-- not only with their email address.
-- ============================================================================

-- Fast lookup over the digits of the stored phone number (any formatting).
CREATE INDEX IF NOT EXISTS idx_profiles_phone_digits
  ON public.profiles ((regexp_replace(COALESCE(phone, ''), '\D', '', 'g')));

-- Copy the phone number captured at sign-up into the profile row.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, phone, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''),
    NULLIF(regexp_replace(COALESCE(NEW.raw_user_meta_data->>'phone', ''), '\D', '', 'g'), ''),
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', '')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
