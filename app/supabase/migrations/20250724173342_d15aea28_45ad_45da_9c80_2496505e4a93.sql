-- Update the social_accounts table to set the correct platform_user_id for YouTube account
UPDATE social_accounts 
SET platform_user_id = 'UCJfATDaoaIB7AOK8na5xrJw'
WHERE username = 'mentalistanandhu2375' 
AND platform = 'youtube' 
AND platform_user_id IS NULL;