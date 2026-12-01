-- Fix RLS policy issues identified by security scan

-- 1. Restrict whitelabel_configs access - currently publicly readable
-- Drop the overly permissive public policy
DROP POLICY IF EXISTS "Public can view active whitelabel configs" ON public.whitelabel_configs;

-- Add more restrictive policies for whitelabel_configs
CREATE POLICY "Authenticated users can view active whitelabel configs" 
ON public.whitelabel_configs 
FOR SELECT 
TO authenticated
USING (is_active = true);

-- 2. Restrict referrers table access - currently allows public access to all active referral codes
-- Drop the overly permissive policy
DROP POLICY IF EXISTS "Users can view all active referral codes" ON public.referrers;

-- Add more restrictive policy - only authenticated users can view referral codes
CREATE POLICY "Authenticated users can view active referral codes" 
ON public.referrers 
FOR SELECT 
TO authenticated
USING (is_active = true);

-- 3. Fix some security-sensitive functions to have proper search_path
-- Update critical functions to have secure search_path
CREATE OR REPLACE FUNCTION public.is_admin(user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    (SELECT is_admin FROM public.profiles WHERE id = user_id),
    false
  );
$function$;

CREATE OR REPLACE FUNCTION public.has_active_subscription(user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    (SELECT (status = 'active' OR status = 'cancelled') AND subscription_end > now() 
     FROM public.user_subscriptions 
     WHERE user_id = has_active_subscription.user_id 
     ORDER BY created_at DESC 
     LIMIT 1),
    false
  );
$function$;

CREATE OR REPLACE FUNCTION public.has_active_razorpay_subscription(user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    (SELECT status = 'active' AND subscription_end > now() 
     FROM public.user_subscriptions 
     WHERE user_id = has_active_razorpay_subscription.user_id 
     ORDER BY created_at DESC 
     LIMIT 1),
    false
  );
$function$;

CREATE OR REPLACE FUNCTION public.get_remaining_account_slots(user_id uuid)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    (SELECT 
      CASE 
        WHEN (status = 'active' OR status = 'cancelled') AND subscription_end > now() 
        THEN accounts_count - (SELECT COUNT(*) FROM public.social_accounts WHERE client_id = user_id)
        ELSE 0
      END
     FROM public.user_subscriptions 
     WHERE user_id = get_remaining_account_slots.user_id 
     ORDER BY created_at DESC 
     LIMIT 1),
    0
  );
$function$;

CREATE OR REPLACE FUNCTION public.get_razorpay_account_slots(user_id uuid)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT COALESCE(
    (SELECT 
      CASE 
        WHEN status = 'active' AND subscription_end > now() 
        THEN accounts_count - (SELECT COUNT(*) FROM public.social_accounts WHERE client_id = user_id)
        ELSE 0
      END
     FROM public.user_subscriptions 
     WHERE user_id = get_razorpay_account_slots.user_id 
     ORDER BY created_at DESC 
     LIMIT 1),
    0
  );
$function$;