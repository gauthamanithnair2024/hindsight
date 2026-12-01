-- Add price_per_account field to whitelabel_configs table
ALTER TABLE public.whitelabel_configs 
ADD COLUMN price_per_account integer DEFAULT 17000;

COMMENT ON COLUMN public.whitelabel_configs.price_per_account IS 'Price per account per month in paise (17000 = ₹170 ≈ $2 USD)';