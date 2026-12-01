-- Create function to mark Instagram account data as inactive when account is deleted
CREATE OR REPLACE FUNCTION public.mark_account_data_inactive(target_platform_user_id text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
AS $$
  UPDATE public.instagram_account_data 
  SET inactive = true, updated_at = now() 
  WHERE platform_user_id = target_platform_user_id AND inactive = false;
$$;