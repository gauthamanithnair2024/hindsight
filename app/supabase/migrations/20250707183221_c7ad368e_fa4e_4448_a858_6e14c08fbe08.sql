-- Mark all orphaned Instagram data as inactive
-- This will mark data from deleted accounts that don't have corresponding active social accounts
UPDATE public.instagram_account_data 
SET inactive = true, updated_at = now()
WHERE platform_user_id NOT IN (
  SELECT DISTINCT platform_user_id 
  FROM public.social_accounts 
  WHERE platform_user_id IS NOT NULL 
  AND status = 'active'
) AND inactive = false;