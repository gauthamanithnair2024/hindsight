-- Add tag_type to tags for client-scoping (Option B: cleaner, less leakage)
-- tag_type = 'client' → used in client dropdown; only these show as clients

ALTER TABLE public.tags
  ADD COLUMN IF NOT EXISTS tag_type text DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_tags_tag_type ON public.tags(tag_type);
CREATE INDEX IF NOT EXISTS idx_tags_user_tag_type ON public.tags(user_id, tag_type);

COMMENT ON COLUMN public.tags.tag_type IS 'Optional type: ''client'' for agency client mapping. Only tags with tag_type=client appear in the client dropdown.';
