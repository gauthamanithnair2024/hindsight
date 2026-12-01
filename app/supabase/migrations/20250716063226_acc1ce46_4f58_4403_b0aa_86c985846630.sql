-- Create razorpay_payments table to track one-time payments
CREATE TABLE public.razorpay_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  razorpay_order_id TEXT UNIQUE NOT NULL,
  razorpay_payment_id TEXT UNIQUE,
  amount INTEGER NOT NULL, -- Amount in paise
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'created', -- created, paid, failed
  subscription_months INTEGER NOT NULL, -- 1, 3, 6, 12
  accounts_count INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  payment_completed_at TIMESTAMPTZ
);

-- Create user_subscriptions table for custom subscription management
CREATE TABLE public.user_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  payment_id UUID REFERENCES public.razorpay_payments(id),
  accounts_count INTEGER NOT NULL DEFAULT 1,
  subscription_start TIMESTAMPTZ NOT NULL,
  subscription_end TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'active', -- active, expired, cancelled
  auto_renew BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.razorpay_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_subscriptions ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for razorpay_payments
CREATE POLICY "Users can view their own payments" 
ON public.razorpay_payments 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Edge functions can manage payments" 
ON public.razorpay_payments 
FOR ALL 
USING (true);

-- Create RLS policies for user_subscriptions
CREATE POLICY "Users can view their own subscriptions" 
ON public.user_subscriptions 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Edge functions can manage subscriptions" 
ON public.user_subscriptions 
FOR ALL 
USING (true);

-- Add Razorpay-specific fields to profiles table
ALTER TABLE public.profiles 
ADD COLUMN razorpay_customer_id TEXT,
ADD COLUMN current_subscription_id UUID REFERENCES public.user_subscriptions(id),
ADD COLUMN subscription_accounts INTEGER DEFAULT 1;

-- Create function to check active subscription
CREATE OR REPLACE FUNCTION public.has_active_razorpay_subscription(user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
AS $$
  SELECT COALESCE(
    (SELECT status = 'active' AND subscription_end > now() 
     FROM public.user_subscriptions 
     WHERE user_id = has_active_razorpay_subscription.user_id 
     ORDER BY created_at DESC 
     LIMIT 1),
    false
  );
$$;

-- Create function to get subscription account slots
CREATE OR REPLACE FUNCTION public.get_razorpay_account_slots(user_id uuid)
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
     WHERE user_id = get_razorpay_account_slots.user_id 
     ORDER BY created_at DESC 
     LIMIT 1),
    0
  );
$$;

-- Create triggers for updated_at
CREATE OR REPLACE FUNCTION public.update_razorpay_payments_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_user_subscriptions_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER update_razorpay_payments_updated_at
BEFORE UPDATE ON public.razorpay_payments
FOR EACH ROW
EXECUTE FUNCTION public.update_razorpay_payments_updated_at();

CREATE TRIGGER update_user_subscriptions_updated_at
BEFORE UPDATE ON public.user_subscriptions
FOR EACH ROW
EXECUTE FUNCTION public.update_user_subscriptions_updated_at();