-- Generic webhook inbox (Edge Function `webhook-events`). Service role inserts; lock down reads as needed.

CREATE TABLE public.webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  source text,
  event_type text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX idx_webhook_events_created_at ON public.webhook_events (created_at DESC);
CREATE INDEX idx_webhook_events_event_type ON public.webhook_events (event_type, created_at DESC);

COMMENT ON TABLE public.webhook_events IS 'Inbound webhook payloads; populated by Edge Function webhook-events.';

ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;

-- No policies: only service role (edge function) should access. Add SELECT policies if the app needs user-facing reads.
