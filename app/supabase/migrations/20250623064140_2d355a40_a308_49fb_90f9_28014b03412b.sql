
-- Add Stripe-specific columns to profiles table
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS stripe_customer_id TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS stripe_subscription_id TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS stripe_subscription_status TEXT;

-- Create a dedicated table for Stripe subscription tracking
CREATE TABLE IF NOT EXISTS public.stripe_subscriptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  stripe_customer_id TEXT NOT NULL,
  stripe_subscription_id TEXT UNIQUE NOT NULL,
  stripe_price_id TEXT NOT NULL,
  status TEXT NOT NULL, -- active, canceled, past_due, etc.
  current_period_start TIMESTAMP WITH TIME ZONE NOT NULL,
  current_period_end TIMESTAMP WITH TIME ZONE NOT NULL,
  cancel_at_period_end BOOLEAN DEFAULT FALSE,
  accounts_count INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add Row Level Security (RLS) for stripe_subscriptions
ALTER TABLE public.stripe_subscriptions ENABLE ROW LEVEL SECURITY;

-- Create policies for stripe_subscriptions table
CREATE POLICY "Users can view their own stripe subscriptions" 
  ON public.stripe_subscriptions 
  FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "Edge functions can manage stripe subscriptions" 
  ON public.stripe_subscriptions 
  FOR ALL 
  USING (true);

-- Create trigger to update updated_at timestamp for stripe_subscriptions
CREATE OR REPLACE FUNCTION public.update_stripe_subscriptions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_stripe_subscriptions_timestamp
  BEFORE UPDATE ON public.stripe_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.update_stripe_subscriptions_updated_at();

-- Create a function to check if user has active Stripe subscription
CREATE OR REPLACE FUNCTION public.has_active_stripe_subscription(user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
AS $function$
  SELECT COALESCE(
    (SELECT status = 'active' AND current_period_end > now() 
     FROM public.stripe_subscriptions 
     WHERE user_id = has_active_stripe_subscription.user_id 
     ORDER BY created_at DESC 
     LIMIT 1),
    false
  );
$function$;

-- Create a function to get Stripe subscription account slots
CREATE OR REPLACE FUNCTION public.get_stripe_account_slots(user_id uuid)
RETURNS integer
LANGUAGE sql
STABLE SECURITY DEFINER
AS $function$
  SELECT COALESCE(
    (SELECT 
      CASE 
        WHEN status = 'active' AND current_period_end > now() 
        THEN accounts_count - (SELECT COUNT(*) FROM public.social_accounts WHERE client_id = user_id)
        ELSE 0
      END
     FROM public.stripe_subscriptions 
     WHERE user_id = get_stripe_account_slots.user_id 
     ORDER BY created_at DESC 
     LIMIT 1),
    0
  );
$function$;
