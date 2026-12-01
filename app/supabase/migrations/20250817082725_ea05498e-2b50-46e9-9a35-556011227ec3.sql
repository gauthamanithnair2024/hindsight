-- Backfill platform_user_id for social_accounts by matching usernames with instagram_account_data
UPDATE social_accounts 
SET platform_user_id = iad.platform_user_id,
    status = 'active'
FROM instagram_account_data iad
WHERE social_accounts.platform_user_id IS NULL 
  AND social_accounts.platform = 'instagram'
  AND LOWER(social_accounts.username) = LOWER(iad.username)
  AND iad.platform_user_id IS NOT NULL;