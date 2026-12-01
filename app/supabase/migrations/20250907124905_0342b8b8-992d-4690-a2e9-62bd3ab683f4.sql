-- Remove the problematic security definer view completely and recreate as security invoker
DROP VIEW IF EXISTS public.v_latest_instagram_status CASCADE;

-- Recreate the view without any security definer properties
CREATE OR REPLACE VIEW public.v_latest_instagram_status 
WITH (security_barrier = true, security_invoker = true) AS
WITH latest_data AS (
  SELECT DISTINCT ON (instagram_account_data.platform_user_id) 
    instagram_account_data.platform_user_id,
    instagram_account_data.username,
    instagram_account_data."BANNED",
    instagram_account_data.inactive,
    instagram_account_data.created_at,
    instagram_account_data.id AS data_id
  FROM instagram_account_data
  WHERE instagram_account_data.platform_user_id IS NOT NULL
  ORDER BY instagram_account_data.platform_user_id, instagram_account_data.created_at DESC
)
SELECT 
  ld.platform_user_id,
  ld.username,
  ld."BANNED",
  ld.inactive,
  ld.created_at AS latest_data_created_at,
  ld.data_id,
  sa.id AS account_id,
  sa.client_id,
  sa.client_email,
  sa.status AS account_status,
  sa.created_at AS account_created_at
FROM latest_data ld
JOIN social_accounts sa ON sa.platform_user_id = ld.platform_user_id
WHERE sa.platform = 'instagram'::text AND sa.status = 'active'::text;