-- API keys for external Edge Function API access
-- Keys are stored as hashes; raw tokens are shown once at creation time.

CREATE TABLE IF NOT EXISTS public.api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NULL,
  key_prefix text NOT NULL,
  key_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz NULL,
  last_used_at timestamptz NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS api_keys_key_hash_unique ON public.api_keys (key_hash);
CREATE INDEX IF NOT EXISTS api_keys_user_id_idx ON public.api_keys (user_id);
CREATE INDEX IF NOT EXISTS api_keys_user_id_revoked_idx ON public.api_keys (user_id, revoked_at);

ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'api_keys' AND policyname = 'Users can view their own api keys'
  ) THEN
    CREATE POLICY "Users can view their own api keys"
      ON public.api_keys
      FOR SELECT
      USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'api_keys' AND policyname = 'Users can create their own api keys'
  ) THEN
    CREATE POLICY "Users can create their own api keys"
      ON public.api_keys
      FOR INSERT
      WITH CHECK (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'api_keys' AND policyname = 'Users can update their own api keys'
  ) THEN
    CREATE POLICY "Users can update their own api keys"
      ON public.api_keys
      FOR UPDATE
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'api_keys' AND policyname = 'Users can delete their own api keys'
  ) THEN
    CREATE POLICY "Users can delete their own api keys"
      ON public.api_keys
      FOR DELETE
      USING (auth.uid() = user_id);
  END IF;
END$$;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.api_keys TO authenticated;
GRANT ALL ON public.api_keys TO service_role;
REVOKE ALL ON public.api_keys FROM anon;

-- Minimal rate-limit helper table (optional; used by Edge function as best-effort).
CREATE TABLE IF NOT EXISTS public.api_request_buckets (
  api_key_id uuid NOT NULL REFERENCES public.api_keys(id) ON DELETE CASCADE,
  window_start timestamptz NOT NULL,
  request_count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (api_key_id, window_start)
);

ALTER TABLE public.api_request_buckets ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.api_request_buckets TO service_role;
REVOKE ALL ON public.api_request_buckets FROM anon;
REVOKE ALL ON public.api_request_buckets FROM authenticated;

