
-- Add plan_id to track subscription tier
ALTER TABLE public.user_subscriptions ADD COLUMN plan_id text;
ALTER TABLE public.razorpay_payments ADD COLUMN plan_id text;
ALTER TABLE public.profiles ADD COLUMN plan_id text;

-- Drop unused table
DROP TABLE IF EXISTS public.subscription_transactions;
