-- Create view to get latest Instagram status for each account
CREATE OR REPLACE VIEW public.v_latest_instagram_status AS
WITH latest_data AS (
  SELECT DISTINCT ON (platform_user_id)
    platform_user_id,
    username,
    "BANNED",
    inactive,
    created_at,
    id as data_id
  FROM public.instagram_account_data
  WHERE platform_user_id IS NOT NULL
  ORDER BY platform_user_id, created_at DESC
)
SELECT 
  ld.platform_user_id,
  ld.username,
  ld."BANNED",
  ld.inactive,
  ld.created_at as latest_data_created_at,
  ld.data_id,
  sa.id as account_id,
  sa.client_id,
  sa.client_email,
  sa.status as account_status,
  sa.created_at as account_created_at
FROM latest_data ld
JOIN public.social_accounts sa ON sa.platform_user_id = ld.platform_user_id
WHERE sa.platform = 'instagram' AND sa.status = 'active';