-- Replace <project-ref> and <anon-key> with your own Supabase project values before running.
-- Create cron job to process the account queue every 2 minutes
SELECT cron.schedule(
  'process-account-queue',
  '*/2 * * * *', -- every 2 minutes
  $$
  SELECT
    net.http_post(
        url:='https://<project-ref>.supabase.co/functions/v1/process-account-queue',
        headers:='{"Content-Type": "application/json", "Authorization": "Bearer <anon-key>"}'::jsonb,
        body:='{}'::jsonb
    ) as request_id;
  $$
);