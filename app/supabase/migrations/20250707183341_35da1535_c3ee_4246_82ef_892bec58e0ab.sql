-- Mark Instagram data as inactive if the username doesn't exist in social_accounts table
UPDATE public.instagram_account_data 
SET inactive = true, updated_at = now()
WHERE username NOT IN (
  SELECT DISTINCT username 
  FROM public.social_accounts 
  WHERE username IS NOT NULL
) AND inactive = false;