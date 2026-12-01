-- Enable replica identity for social_accounts table to capture full row data
ALTER TABLE public.social_accounts REPLICA IDENTITY FULL;