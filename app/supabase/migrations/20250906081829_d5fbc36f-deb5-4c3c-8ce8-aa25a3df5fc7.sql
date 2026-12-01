-- Fix security definer functions by adding proper search_path settings
-- This addresses the security warnings from the linter

-- Fix has_active_razorpay_subscription function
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

-- Fix get_razorpay_account_slots function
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

-- Fix delete_account_data function
CREATE OR REPLACE FUNCTION public.delete_account_data(target_platform_user_id text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  DELETE FROM public.instagram_account_data 
  WHERE platform_user_id = target_platform_user_id;
$function$;

-- Fix is_admin function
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

-- Fix handle_new_user function
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, origin)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.raw_user_meta_data->>'origin'
  );
  RETURN NEW;
END;
$function$;

-- Fix has_active_subscription function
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

-- Fix get_remaining_account_slots function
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