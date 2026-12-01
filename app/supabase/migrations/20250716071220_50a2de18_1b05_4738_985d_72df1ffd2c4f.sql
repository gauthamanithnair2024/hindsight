-- Remove Stripe-related tables and columns

-- Drop stripe_subscriptions table
DROP TABLE IF EXISTS public.stripe_subscriptions;

-- Remove Stripe-related columns from profiles table
ALTER TABLE public.profiles 
DROP COLUMN IF EXISTS stripe_customer_id,
DROP COLUMN IF EXISTS stripe_subscription_id, 
DROP COLUMN IF EXISTS stripe_subscription_status;

-- Drop Stripe-related functions
DROP FUNCTION IF EXISTS public.has_active_stripe_subscription(uuid);
DROP FUNCTION IF EXISTS public.get_stripe_account_slots(uuid);
DROP FUNCTION IF EXISTS public.update_stripe_subscriptions_updated_at();

-- Update the existing has_active_subscription function to use Razorpay only
CREATE OR REPLACE FUNCTION public.has_active_subscription(user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
AS $$
  SELECT COALESCE(
    (SELECT status = 'active' AND subscription_end > now() 
     FROM public.user_subscriptions 
     WHERE user_id = has_active_subscription.user_id 
     ORDER BY created_at DESC 
     LIMIT 1),
    false
  );
$$;

-- Update the existing get_remaining_account_slots function to use Razorpay only
CREATE OR REPLACE FUNCTION public.get_remaining_account_slots(user_id uuid)
RETURNS integer
LANGUAGE sql
STABLE SECURITY DEFINER
AS $$
  SELECT COALESCE(
    (SELECT 
      CASE 
        WHEN status = 'active' AND subscription_end > now() 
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