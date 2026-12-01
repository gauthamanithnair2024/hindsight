-- Add origin column to whitelabel_configs table
ALTER TABLE public.whitelabel_configs 
ADD COLUMN IF NOT EXISTS origin text;

-- Add index on origin for better performance
CREATE INDEX IF NOT EXISTS idx_whitelabel_configs_origin ON public.whitelabel_configs(origin);

-- Update RLS policies to include origin checking
DROP POLICY IF EXISTS "Anonymous users can view active whitelabel configs for branding" ON public.whitelabel_configs;
DROP POLICY IF EXISTS "Authenticated users can view active whitelabel configs" ON public.whitelabel_configs;

-- Create new policy that checks origin
CREATE POLICY "Users can view whitelabel configs for their origin" 
ON public.whitelabel_configs 
FOR SELECT 
USING (
  is_active = true AND 
  (
    origin IS NULL OR 
    origin = (SELECT profiles.origin FROM profiles WHERE profiles.id = auth.uid()) OR
    auth.uid() IS NULL  -- Allow anonymous access for branding
  )
);