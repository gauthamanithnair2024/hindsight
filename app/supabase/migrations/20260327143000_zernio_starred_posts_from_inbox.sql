-- Starred posts ingestion from social inbox messages.
-- Users can mark one connected account as collector for each client tag.

CREATE TABLE public.zernio_collector_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  client_tag_id uuid NOT NULL REFERENCES public.tags (id) ON DELETE CASCADE,
  zernio_profile_id text NOT NULL,
  account_id text NOT NULL,
  platform text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  CONSTRAINT zernio_collector_accounts_client_unique UNIQUE (client_tag_id)
);

CREATE TABLE public.zernio_starred_posts_inbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  client_tag_id uuid NOT NULL REFERENCES public.tags (id) ON DELETE CASCADE,
  zernio_profile_id text NOT NULL,
  collector_account_id text NOT NULL,
  conversation_id text,
  source_message_id text,
  sender_name text,
  message_text text NOT NULL DEFAULT '',
  extracted_urls text[] NOT NULL DEFAULT '{}',
  raw_message jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE public.zernio_starred_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  client_tag_id uuid NOT NULL REFERENCES public.tags (id) ON DELETE CASCADE,
  zernio_profile_id text NOT NULL,
  collector_account_id text NOT NULL,
  platform text NOT NULL DEFAULT 'instagram',
  post_url text NOT NULL,
  post_code text,
  submitted_by text,
  source_inbox_id uuid REFERENCES public.zernio_starred_posts_inbox (id) ON DELETE SET NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT zernio_starred_posts_unique_per_client UNIQUE (client_tag_id, post_url)
);

CREATE INDEX idx_zernio_starred_posts_client_created
  ON public.zernio_starred_posts (client_tag_id, created_at DESC);

CREATE INDEX idx_zernio_starred_posts_inbox_client_created
  ON public.zernio_starred_posts_inbox (client_tag_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.set_zernio_collector_accounts_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_zernio_collector_accounts_updated_at
  BEFORE UPDATE ON public.zernio_collector_accounts
  FOR EACH ROW EXECUTE FUNCTION public.set_zernio_collector_accounts_updated_at();

ALTER TABLE public.zernio_collector_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zernio_starred_posts_inbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.zernio_starred_posts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "zernio_collector_accounts_select"
  ON public.zernio_collector_accounts FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.tags t
      WHERE t.id = zernio_collector_accounts.client_tag_id
        AND t.user_id = auth.uid()
        AND t.tag_type = 'client'
    )
  );

CREATE POLICY "zernio_collector_accounts_insert"
  ON public.zernio_collector_accounts FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.tags t
      WHERE t.id = zernio_collector_accounts.client_tag_id
        AND t.user_id = auth.uid()
        AND t.tag_type = 'client'
    )
  );

CREATE POLICY "zernio_collector_accounts_update"
  ON public.zernio_collector_accounts FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.tags t
      WHERE t.id = zernio_collector_accounts.client_tag_id
        AND t.user_id = auth.uid()
        AND t.tag_type = 'client'
    )
  );

CREATE POLICY "zernio_collector_accounts_delete"
  ON public.zernio_collector_accounts FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.tags t
      WHERE t.id = zernio_collector_accounts.client_tag_id
        AND t.user_id = auth.uid()
        AND t.tag_type = 'client'
    )
  );

CREATE POLICY "zernio_starred_posts_inbox_select"
  ON public.zernio_starred_posts_inbox FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.tags t
      WHERE t.id = zernio_starred_posts_inbox.client_tag_id
        AND t.user_id = auth.uid()
        AND t.tag_type = 'client'
    )
  );

CREATE POLICY "zernio_starred_posts_inbox_insert"
  ON public.zernio_starred_posts_inbox FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.tags t
      WHERE t.id = zernio_starred_posts_inbox.client_tag_id
        AND t.user_id = auth.uid()
        AND t.tag_type = 'client'
    )
  );

CREATE POLICY "zernio_starred_posts_select"
  ON public.zernio_starred_posts FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.tags t
      WHERE t.id = zernio_starred_posts.client_tag_id
        AND t.user_id = auth.uid()
        AND t.tag_type = 'client'
    )
  );

CREATE POLICY "zernio_starred_posts_insert"
  ON public.zernio_starred_posts FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.tags t
      WHERE t.id = zernio_starred_posts.client_tag_id
        AND t.user_id = auth.uid()
        AND t.tag_type = 'client'
    )
  );

CREATE POLICY "zernio_starred_posts_update"
  ON public.zernio_starred_posts FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.tags t
      WHERE t.id = zernio_starred_posts.client_tag_id
        AND t.user_id = auth.uid()
        AND t.tag_type = 'client'
    )
  );

CREATE POLICY "zernio_starred_posts_delete"
  ON public.zernio_starred_posts FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.tags t
      WHERE t.id = zernio_starred_posts.client_tag_id
        AND t.user_id = auth.uid()
        AND t.tag_type = 'client'
    )
  );

