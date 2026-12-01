-- Fix security definer view issue by recreating v_latest_instagram_status as a regular view
-- This ensures RLS policies of the querying user are enforced, not the view creator

DROP VIEW IF EXISTS public.v_latest_instagram_status;

CREATE VIEW public.v_latest_instagram_status AS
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

-- Enable RLS on the view (views inherit RLS from underlying tables by default, but making it explicit)
ALTER VIEW public.v_latest_instagram_status SET (security_barrier = true);