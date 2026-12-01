-- Fix ambiguous column reference in user_owns_platform_account function
-- by using table aliases to make column references explicit
CREATE OR REPLACE FUNCTION public.user_owns_platform_account(user_id uuid, platform_user_id text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Check if the user owns this platform account through social_accounts table
  -- Using explicit table alias to avoid ambiguous column reference
  RETURN EXISTS (
    SELECT 1 
    FROM public.social_accounts sa 
    WHERE sa.client_id = user_id 
    AND sa.platform_user_id = platform_user_id
  );
END;
$function$;

-- Update RLS policies to use explicit table references for platform_user_id
-- This prevents ambiguous column references during query execution

-- Drop and recreate RLS policies for instagram_account_data with explicit column references
DROP POLICY IF EXISTS "Users can view their own instagram data" ON public.instagram_account_data;

CREATE POLICY "Users can view their own instagram data" 
ON public.instagram_account_data 
FOR SELECT 
USING (
  is_admin(auth.uid()) OR 
  user_owns_platform_account(auth.uid(), instagram_account_data.platform_user_id)
);

-- Drop and recreate RLS policies for youtube_account_data with explicit column references
DROP POLICY IF EXISTS "Users can view their own youtube data" ON public.youtube_account_data;

CREATE POLICY "Users can view their own youtube data" 
ON public.youtube_account_data 
FOR SELECT 
USING (
  is_admin(auth.uid()) OR 
  user_owns_platform_account(auth.uid(), youtube_account_data.platform_user_id)
);

-- Drop and recreate RLS policies for tiktok_account_data with explicit column references
DROP POLICY IF EXISTS "Users can view their own tiktok data" ON public.tiktok_account_data;

CREATE POLICY "Users can view their own tiktok data" 
ON public.tiktok_account_data 
FOR SELECT 
USING (
  is_admin(auth.uid()) OR 
  user_owns_platform_account(auth.uid(), tiktok_account_data.platform_user_id)
);