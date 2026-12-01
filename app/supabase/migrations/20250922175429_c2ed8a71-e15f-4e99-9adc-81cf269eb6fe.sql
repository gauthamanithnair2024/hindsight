-- First, make the domain column nullable since it's now optional/legacy
ALTER TABLE public.whitelabel_configs ALTER COLUMN domain DROP NOT NULL;

-- Remove the unique constraint on domain field since we're using subdomain_prefix now
ALTER TABLE public.whitelabel_configs DROP CONSTRAINT IF EXISTS whitelabel_configs_domain_key;

-- Add a unique constraint on subdomain_prefix instead (but allow nulls for legacy configs)
ALTER TABLE public.whitelabel_configs ADD CONSTRAINT whitelabel_configs_subdomain_prefix_key 
  UNIQUE (subdomain_prefix) DEFERRABLE INITIALLY DEFERRED;

-- Update any empty domain strings to null to clean up data
UPDATE public.whitelabel_configs SET domain = NULL WHERE domain = '';