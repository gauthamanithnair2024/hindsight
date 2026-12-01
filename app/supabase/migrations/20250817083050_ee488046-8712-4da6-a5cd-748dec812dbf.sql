-- First, let's see what we're about to delete (this is just for information)
-- This query shows accounts that will be removed
SELECT 
    username,
    platform,
    client_email,
    created_at,
    status,
    'Will be deleted - NULL platform_user_id' as reason
FROM social_accounts 
WHERE platform_user_id IS NULL;

-- Delete all social_accounts with NULL platform_user_id
-- This also cascades to delete related account_tags automatically
DELETE FROM social_accounts 
WHERE platform_user_id IS NULL;