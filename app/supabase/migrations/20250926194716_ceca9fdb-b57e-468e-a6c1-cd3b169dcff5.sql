-- Fix RLS policies by handling dependencies properly
-- Drop all dependent policies first, then recreate the function and policies

-- Drop policies that depend on the user_owns_platform_account function
DROP POLICY IF EXISTS "Users can view their own instagram data" ON public.instagram_account_data;
DROP POLICY IF EXISTS "Users can view their own youtube data" ON public.youtube_account_data;  
DROP POLICY IF EXISTS "Users can view their own tiktok data" ON public.tiktok_account_data;

-- Now we can drop and recreate the function
DROP FUNCTION IF EXISTS public.user_owns_platform_account(uuid, text) CASCADE;

-- Recreate the function with proper logic
CREATE OR REPLACE FUNCTION public.user_owns_platform_account(user_id UUID, platform_user_id TEXT)
RETURNS BOOLEAN AS $$
BEGIN
  -- Check if the user owns this platform account through social_accounts table
  RETURN EXISTS (
    SELECT 1 
    FROM public.social_accounts sa 
    WHERE sa.client_id = user_id 
    AND sa.platform_user_id = platform_user_id
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Recreate improved RLS policies for all platform tables
CREATE POLICY "Users can view their own instagram data" 
ON public.instagram_account_data 
FOR SELECT 
TO authenticated 
USING (
  -- Allow if user is admin
  public.is_admin(auth.uid()) 
  OR 
  -- Allow if user owns the platform account
  public.user_owns_platform_account(auth.uid(), platform_user_id)
);

CREATE POLICY "Users can view their own youtube data" 
ON public.youtube_account_data 
FOR SELECT 
TO authenticated 
USING (
  -- Allow if user is admin
  public.is_admin(auth.uid()) 
  OR 
  -- Allow if user owns the platform account
  public.user_owns_platform_account(auth.uid(), platform_user_id)
);

CREATE POLICY "Users can view their own tiktok data" 
ON public.tiktok_account_data 
FOR SELECT 
TO authenticated 
USING (
  -- Allow if user is admin
  public.is_admin(auth.uid()) 
  OR 
  -- Allow if user owns the platform account
  public.user_owns_platform_account(auth.uid(), platform_user_id)
);

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION public.user_owns_platform_account(UUID, TEXT) TO authenticated;