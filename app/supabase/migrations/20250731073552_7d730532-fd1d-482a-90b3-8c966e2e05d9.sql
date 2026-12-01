-- Fix search path security warning for the new function
CREATE OR REPLACE FUNCTION public.detect_account_abuse(check_user_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COUNT(*) > 10
  FROM public.account_history
  WHERE user_id = check_user_id
    AND created_at > NOW() - INTERVAL '24 hours';
$$;