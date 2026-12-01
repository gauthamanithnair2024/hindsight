-- Remove the unique constraint on domain field since we're using subdomain_prefix now
-- and domain is now just a legacy/optional field
ALTER TABLE public.whitelabel_configs DROP CONSTRAINT IF EXISTS whitelabel_configs_domain_key;

-- Add a unique constraint on subdomain_prefix instead (but allow nulls)
ALTER TABLE public.whitelabel_configs ADD CONSTRAINT whitelabel_configs_subdomain_prefix_key 
  UNIQUE (subdomain_prefix) DEFERRABLE INITIALLY DEFERRED;

-- Update any empty domain strings to null to avoid future conflicts
UPDATE public.whitelabel_configs SET domain = NULL WHERE domain = '';