-- Add subdomain deployment fields to whitelabel_configs table
ALTER TABLE public.whitelabel_configs 
ADD COLUMN subdomain_prefix TEXT,
ADD COLUMN deployment_status TEXT DEFAULT 'not_deployed' CHECK (deployment_status IN ('not_deployed', 'pending', 'deployed', 'failed')),
ADD COLUMN deployment_url TEXT,
ADD COLUMN deployment_notes TEXT,
ADD COLUMN auto_deploy BOOLEAN DEFAULT false,
ADD COLUMN created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
ADD COLUMN updated_at TIMESTAMP WITH TIME ZONE DEFAULT now();

-- Create trigger for automatic timestamp updates on whitelabel_configs
CREATE TRIGGER update_whitelabel_configs_updated_at
BEFORE UPDATE ON public.whitelabel_configs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();