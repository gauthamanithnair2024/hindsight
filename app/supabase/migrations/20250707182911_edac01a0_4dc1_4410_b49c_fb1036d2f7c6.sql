-- Add inactive column to instagram_account_data table for soft deletes
ALTER TABLE public.instagram_account_data 
ADD COLUMN inactive boolean NOT NULL DEFAULT false;

-- Create index for better performance when filtering inactive records
CREATE INDEX idx_instagram_account_data_inactive ON public.instagram_account_data(inactive);

-- Create index combining platform_user_id and inactive for optimal queries
CREATE INDEX idx_instagram_account_data_platform_inactive ON public.instagram_account_data(platform_user_id, inactive);