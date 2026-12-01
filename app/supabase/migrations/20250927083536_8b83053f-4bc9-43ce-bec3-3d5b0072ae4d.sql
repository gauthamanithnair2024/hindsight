-- Fix ambiguous platform_user_id by recreating function and policies in correct order
-- 1) Drop dependent policies first
DROP POLICY IF EXISTS "Users can view their own instagram data" ON public.instagram_account_data;
DROP POLICY IF EXISTS "Users can view their own youtube data" ON public.youtube_account_data;
DROP POLICY IF EXISTS "Users can view their own tiktok data" ON public.tiktok_account_data;

-- 2) Drop and recreate the function with safe parameter name
DROP FUNCTION IF EXISTS public.user_owns_platform_account(uuid, text);

CREATE OR REPLACE FUNCTION public.user_owns_platform_account(user_id uuid, p_platform_user_id text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  RETURN EXISTS (
    SELECT 1 
    FROM public.social_accounts sa 
    WHERE sa.client_id = user_id 
      AND sa.platform_user_id = p_platform_user_id
  );
END;
$function$;

-- 3) Recreate policies with fully-qualified column references
CREATE POLICY "Users can view their own instagram data" 
ON public.instagram_account_data 
FOR SELECT 
USING (
  is_admin(auth.uid()) OR 
  user_owns_platform_account(auth.uid(), instagram_account_data.platform_user_id)
);

CREATE POLICY "Users can view their own youtube data" 
ON public.youtube_account_data 
FOR SELECT 
USING (
  is_admin(auth.uid()) OR 
  user_owns_platform_account(auth.uid(), youtube_account_data.platform_user_id)
);

CREATE POLICY "Users can view their own tiktok data" 
ON public.tiktok_account_data 
FOR SELECT 
USING (
  is_admin(auth.uid()) OR 
  user_owns_platform_account(auth.uid(), tiktok_account_data.platform_user_id)
);