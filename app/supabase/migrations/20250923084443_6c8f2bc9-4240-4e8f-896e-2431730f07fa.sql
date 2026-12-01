-- Enable replica identity for social_accounts table to capture full row data
ALTER TABLE public.social_accounts REPLICA IDENTITY FULL;

-- Add social_accounts table to realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE public.social_accounts;