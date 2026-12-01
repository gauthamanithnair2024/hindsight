-- Fix critical security vulnerability: Restrict access to social media analytics data
-- Users should only be able to access analytics for accounts they own

-- First, create a security definer function to check if a user owns a specific platform account
CREATE OR REPLACE FUNCTION public.user_owns_platform_account(user_id uuid, target_platform_user_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 
    FROM social_accounts 
    WHERE client_id = user_id 
      AND platform_user_id = target_platform_user_id
      AND status = 'active'
  );
$$;

-- Update Instagram account data policies
DROP POLICY IF EXISTS "Users can view instagram data" ON instagram_account_data;

CREATE POLICY "Users can view their own instagram data" 
ON instagram_account_data 
FOR SELECT 
TO authenticated
USING (
  platform_user_id IS NOT NULL 
  AND public.user_owns_platform_account(auth.uid(), platform_user_id)
);

-- Update YouTube account data policies  
DROP POLICY IF EXISTS "Users can view youtube data" ON youtube_account_data;

CREATE POLICY "Users can view their own youtube data" 
ON youtube_account_data 
FOR SELECT 
TO authenticated
USING (
  platform_user_id IS NOT NULL 
  AND public.user_owns_platform_account(auth.uid(), platform_user_id)
);

-- Update TikTok account data policies
DROP POLICY IF EXISTS "Users can view tiktok data" ON tiktok_account_data;

CREATE POLICY "Users can view their own tiktok data" 
ON tiktok_account_data 
FOR SELECT 
TO authenticated
USING (
  platform_user_id IS NOT NULL 
  AND public.user_owns_platform_account(auth.uid(), platform_user_id)
);

-- Add admin override policies (admins can view all data for moderation purposes)
CREATE POLICY "Admins can view all instagram data" 
ON instagram_account_data 
FOR SELECT 
TO authenticated
USING (public.is_admin(auth.uid()));

CREATE POLICY "Admins can view all youtube data" 
ON youtube_account_data 
FOR SELECT 
TO authenticated
USING (public.is_admin(auth.uid()));

CREATE POLICY "Admins can view all tiktok data" 
ON tiktok_account_data 
FOR SELECT 
TO authenticated
USING (public.is_admin(auth.uid()));

-- Ensure service role policies remain intact for data ingestion
-- (These already exist and don't need changes)