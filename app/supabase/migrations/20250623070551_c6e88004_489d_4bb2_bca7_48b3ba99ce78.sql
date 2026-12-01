
-- Remove PayPal-related columns from profiles table
ALTER TABLE public.profiles DROP COLUMN IF EXISTS paypal_order_id;
ALTER TABLE public.profiles DROP COLUMN IF EXISTS paypal_capture_id;

-- Remove PayPal-related columns from subscription_transactions table
ALTER TABLE public.subscription_transactions DROP COLUMN IF EXISTS paypal_order_id;
ALTER TABLE public.subscription_transactions DROP COLUMN IF EXISTS paypal_capture_id;
