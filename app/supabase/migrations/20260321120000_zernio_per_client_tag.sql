-- Zernio workspace: one per CLIENT tag (tags.id where tag_type = 'client'), not per auth user.
-- Replaces user_id ownership with client_tag_id; legacy rows are cleared (re-link per client).

DROP POLICY IF EXISTS "zernio_user_profiles_select_own" ON public.zernio_user_profiles;
DROP POLICY IF EXISTS "zernio_user_profiles_insert_own" ON public.zernio_user_profiles;
DROP POLICY IF EXISTS "zernio_user_profiles_update_own" ON public.zernio_user_profiles;
DROP POLICY IF EXISTS "zernio_user_profiles_delete_own" ON public.zernio_user_profiles;

ALTER TABLE public.zernio_user_profiles
  DROP CONSTRAINT IF EXISTS zernio_user_profiles_user_id_key;

ALTER TABLE public.zernio_user_profiles
  DROP CONSTRAINT IF EXISTS zernio_user_profiles_user_id_zernio_profile_id_key;

ALTER TABLE public.zernio_user_profiles
  DROP CONSTRAINT IF EXISTS zernio_user_profiles_user_id_fkey;

ALTER TABLE public.zernio_user_profiles
  ADD COLUMN IF NOT EXISTS client_tag_id uuid REFERENCES public.tags (id) ON DELETE CASCADE;

-- Cannot map old user-only rows to a client tag
DELETE FROM public.zernio_user_profiles;

DROP INDEX IF EXISTS idx_zernio_user_profiles_user_id;

ALTER TABLE public.zernio_user_profiles
  DROP COLUMN IF EXISTS user_id CASCADE;

CREATE INDEX IF NOT EXISTS idx_zernio_user_profiles_client_tag_id
  ON public.zernio_user_profiles (client_tag_id);

ALTER TABLE public.zernio_user_profiles
  ALTER COLUMN client_tag_id SET NOT NULL;

ALTER TABLE public.zernio_user_profiles
  ADD CONSTRAINT zernio_user_profiles_client_tag_id_key UNIQUE (client_tag_id);

COMMENT ON TABLE public.zernio_user_profiles IS 'One Zernio profile per client tag (tag_type=client); login-connected social accounts only (not Influencer Hub / social_accounts).';

-- RLS: only the owner of the client tag can access the row; tag must be type client
CREATE POLICY "zernio_user_profiles_select_client_tag"
  ON public.zernio_user_profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1
      FROM public.tags t
      WHERE t.id = zernio_user_profiles.client_tag_id
        AND t.user_id = auth.uid()
        AND t.tag_type = 'client'
    )
  );

CREATE POLICY "zernio_user_profiles_insert_client_tag"
  ON public.zernio_user_profiles FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.tags t
      WHERE t.id = client_tag_id
        AND t.user_id = auth.uid()
        AND t.tag_type = 'client'
    )
  );

CREATE POLICY "zernio_user_profiles_update_client_tag"
  ON public.zernio_user_profiles FOR UPDATE
  USING (
    EXISTS (
      SELECT 1
      FROM public.tags t
      WHERE t.id = zernio_user_profiles.client_tag_id
        AND t.user_id = auth.uid()
        AND t.tag_type = 'client'
    )
  );

CREATE POLICY "zernio_user_profiles_delete_client_tag"
  ON public.zernio_user_profiles FOR DELETE
  USING (
    EXISTS (
      SELECT 1
      FROM public.tags t
      WHERE t.id = zernio_user_profiles.client_tag_id
        AND t.user_id = auth.uid()
        AND t.tag_type = 'client'
    )
  );
