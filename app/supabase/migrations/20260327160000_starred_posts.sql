-- Persistent starred posts scoped to selected client tag.

CREATE TABLE public.starred_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  client_tag_id uuid NOT NULL REFERENCES public.tags (id) ON DELETE CASCADE,
  source text NOT NULL,
  source_post_id text NOT NULL,
  platform text,
  url text,
  title text,
  preview text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT starred_posts_unique_per_client UNIQUE (client_tag_id, source, source_post_id)
);

CREATE INDEX idx_starred_posts_client_created
  ON public.starred_posts (client_tag_id, created_at DESC);

ALTER TABLE public.starred_posts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "starred_posts_select"
  ON public.starred_posts FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.tags t
      WHERE t.id = starred_posts.client_tag_id
        AND t.user_id = auth.uid()
        AND t.tag_type = 'client'
    )
  );

CREATE POLICY "starred_posts_insert"
  ON public.starred_posts FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.tags t
      WHERE t.id = starred_posts.client_tag_id
        AND t.user_id = auth.uid()
        AND t.tag_type = 'client'
    )
  );

CREATE POLICY "starred_posts_delete"
  ON public.starred_posts FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.tags t
      WHERE t.id = starred_posts.client_tag_id
        AND t.user_id = auth.uid()
        AND t.tag_type = 'client'
    )
  );

