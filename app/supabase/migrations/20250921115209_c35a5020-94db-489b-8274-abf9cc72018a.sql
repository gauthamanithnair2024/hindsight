-- Create whitelabel_configs table
CREATE TABLE public.whitelabel_configs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  domain TEXT NOT NULL UNIQUE,
  app_name TEXT NOT NULL,
  logo_url TEXT,
  primary_color TEXT DEFAULT 'hsl(263 70% 50%)',
  secondary_color TEXT DEFAULT 'hsl(210 40% 98%)',
  allowed_routes JSONB DEFAULT '[]'::jsonb,
  features JSONB DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by_admin_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.whitelabel_configs ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Super admins can manage whitelabel configs" 
ON public.whitelabel_configs 
FOR ALL 
USING (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
    AND "SUPER_ADMIN" = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() 
    AND "SUPER_ADMIN" = true
  )
);

-- Allow public read access for active configs (needed for domain detection)
CREATE POLICY "Public can view active whitelabel configs" 
ON public.whitelabel_configs 
FOR SELECT 
USING (is_active = true);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_whitelabel_configs_updated_at
BEFORE UPDATE ON public.whitelabel_configs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Add index for domain lookups
CREATE INDEX idx_whitelabel_configs_domain ON public.whitelabel_configs(domain);
CREATE INDEX idx_whitelabel_configs_active ON public.whitelabel_configs(is_active);