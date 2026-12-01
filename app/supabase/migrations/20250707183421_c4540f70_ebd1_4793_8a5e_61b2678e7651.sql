-- Drop existing function and recreate with username parameter
DROP FUNCTION IF EXISTS public.mark_account_data_inactive(text);

CREATE OR REPLACE FUNCTION public.mark_account_data_inactive(target_username text)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
AS $$
  UPDATE public.instagram_account_data 
  SET inactive = true, updated_at = now() 
  WHERE username = target_username AND inactive = false;
$$;