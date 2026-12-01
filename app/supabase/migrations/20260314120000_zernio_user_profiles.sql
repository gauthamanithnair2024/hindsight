-- Maps app users to Zernio profile IDs (OAuth + API container). Stats/posts are fetched live from Zernio.

CREATE TABLE public.zernio_user_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  zernio_profile_id text NOT NULL,
  display_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, zernio_profile_id)
);

CREATE INDEX idx_zernio_user_profiles_user_id ON public.zernio_user_profiles (user_id);

ALTER TABLE public.zernio_user_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "zernio_user_profiles_select_own"
  ON public.zernio_user_profiles FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "zernio_user_profiles_insert_own"
  ON public.zernio_user_profiles FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "zernio_user_profiles_update_own"
  ON public.zernio_user_profiles FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "zernio_user_profiles_delete_own"
  ON public.zernio_user_profiles FOR DELETE
  USING (auth.uid() = user_id);

COMMENT ON TABLE public.zernio_user_profiles IS 'Links Supabase users to Zernio API profile IDs; social data stays in Zernio.';
