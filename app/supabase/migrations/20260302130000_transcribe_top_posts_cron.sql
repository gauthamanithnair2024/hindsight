-- Replace <project-ref> and <anon-key> with your own Supabase project values before running.
-- Cron: auto-transcribe top 1 untranscribed reel per run (every 10 min)
-- Spaced out: ~6 runs/hour, ~25 posts in ~4 hours. Low load, background.
-- Uses same anon key pattern as process-account-queue
SELECT cron.schedule(
  'transcribe-top-posts-cron',
  '*/10 * * * *', -- every 10 minutes
  $$
  SELECT
    net.http_post(
      url := 'https://<project-ref>.supabase.co/functions/v1/transcribe-top-posts-cron',
      headers := '{"Content-Type": "application/json", "Authorization": "Bearer <anon-key>"}'::jsonb,
      body := '{}'::jsonb
    ) AS request_id;
  $$
);
