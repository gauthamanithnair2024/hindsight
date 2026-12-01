-- Update database functions to handle cancelled subscriptions that are still active until expiry

-- Update has_active_subscription to include cancelled subscriptions that haven't expired
CREATE OR REPLACE FUNCTION public.has_active_subscription(user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
AS $$
  SELECT COALESCE(
    (SELECT (status = 'active' OR status = 'cancelled') AND subscription_end > now() 
     FROM public.user_subscriptions 
     WHERE user_id = has_active_subscription.user_id 
     ORDER BY created_at DESC 
     LIMIT 1),
    false
  );
$$;

-- Update get_remaining_account_slots to include cancelled subscriptions that haven't expired
CREATE OR REPLACE FUNCTION public.get_remaining_account_slots(user_id uuid)
RETURNS integer
LANGUAGE sql
STABLE SECURITY DEFINER
AS $$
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
$$;