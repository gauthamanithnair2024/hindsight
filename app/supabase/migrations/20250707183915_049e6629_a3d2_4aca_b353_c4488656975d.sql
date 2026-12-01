-- Drop the inactive-based function and create one that deletes data based on platform_user_id
DROP FUNCTION IF EXISTS public.mark_account_data_inactive(text);

CREATE OR REPLACE FUNCTION public.delete_account_data(target_platform_user_id text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
AS $$
  DELETE FROM public.instagram_account_data 
  WHERE platform_user_id = target_platform_user_id;
$$;