-- Add subdomain deployment fields to whitelabel_configs table
ALTER TABLE public.whitelabel_configs 
ADD COLUMN subdomain_prefix TEXT,
ADD COLUMN deployment_status TEXT DEFAULT 'not_deployed' CHECK (deployment_status IN ('not_deployed', 'pending', 'deployed', 'failed')),
ADD COLUMN deployment_url TEXT,
ADD COLUMN deployment_notes TEXT,
ADD COLUMN auto_deploy BOOLEAN DEFAULT false;