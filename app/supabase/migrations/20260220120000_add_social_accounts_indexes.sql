-- Add indexes on social_accounts for faster client_id, status, and platform_user_id lookups
-- Fixes full table scans on heavily queried columns (RLS, Dashboard, Compare, TopPosts, etc.)

CREATE INDEX IF NOT EXISTS idx_social_accounts_client_id ON public.social_accounts(client_id);
CREATE INDEX IF NOT EXISTS idx_social_accounts_client_status ON public.social_accounts(client_id, status);
CREATE INDEX IF NOT EXISTS idx_social_accounts_platform_user_id ON public.social_accounts(platform_user_id);
