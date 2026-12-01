-- Drop the trigger first
DROP TRIGGER IF EXISTS auto_populate_platform_user_id_trigger ON public.social_accounts;

-- Drop the function
DROP FUNCTION IF EXISTS public.auto_populate_platform_user_id();