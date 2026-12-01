-- Fix critical security vulnerability: Remove public access to social accounts
-- The "Users can view all social accounts for duplicate checking" policy exposes all user data

-- Drop the dangerous public SELECT policy
DROP POLICY IF EXISTS "Users can view all social accounts for duplicate checking" ON social_accounts;

-- Create a secure server-side function for duplicate checking
-- This function only returns boolean results, not sensitive user data
CREATE OR REPLACE FUNCTION public.check_account_duplicate(
  check_username text,
  check_platform text,
  check_platform_user_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'username_exists', EXISTS(
      SELECT 1 FROM social_accounts 
      WHERE LOWER(username) = LOWER(check_username) 
      AND platform = check_platform
      AND status = 'active'
    ),
    'platform_id_exists', CASE 
      WHEN check_platform_user_id IS NOT NULL THEN
        EXISTS(
          SELECT 1 FROM social_accounts 
          WHERE platform_user_id = check_platform_user_id 
          AND platform = check_platform
          AND status = 'active'
        )
      ELSE false
    END,
    'can_add', NOT EXISTS(
      SELECT 1 FROM social_accounts 
      WHERE (
        (LOWER(username) = LOWER(check_username)) OR 
        (check_platform_user_id IS NOT NULL AND platform_user_id = check_platform_user_id)
      )
      AND platform = check_platform
      AND status = 'active'
    )
  );
$$;

-- Create a function to check if current user already has this account
CREATE OR REPLACE FUNCTION public.user_has_account(
  check_username text,
  check_platform text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS(
    SELECT 1 FROM social_accounts 
    WHERE client_id = auth.uid()
    AND LOWER(username) = LOWER(check_username) 
    AND platform = check_platform
    AND status = 'active'
  );
$$;

-- The following policies remain secure and unchanged:
-- ✅ "Users can view their own social accounts" USING (auth.uid() = client_id) 
-- ✅ "Users can insert their own social accounts" WITH CHECK (auth.uid() = client_id)
-- ✅ "Users can update their own social accounts" USING (auth.uid() = client_id)
-- ✅ "Users can delete their own social accounts" USING (auth.uid() = client_id)
-- ✅ "Admins have full access to social accounts" USING (public.is_admin(auth.uid()))