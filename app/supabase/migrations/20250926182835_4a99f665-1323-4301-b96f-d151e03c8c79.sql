-- Drop and recreate the account summaries view with platform_user_id
DROP VIEW IF EXISTS v_account_summaries;

CREATE VIEW v_account_summaries AS
SELECT 
  sa.id as account_id,
  sa.username,
  sa.platform,
  sa.client_id,
  sa.status,
  sa.platform_user_id,
  sa.created_at as account_created_at,
  CASE 
    WHEN sa.platform = 'instagram' THEN ias.total_posts
    WHEN sa.platform = 'youtube' THEN yas.total_posts  
    WHEN sa.platform = 'tiktok' THEN tas.total_posts
  END as total_posts,
  CASE 
    WHEN sa.platform = 'instagram' THEN ias.engagement_rate
    WHEN sa.platform = 'youtube' THEN yas.engagement_rate
    WHEN sa.platform = 'tiktok' THEN tas.engagement_rate
  END as engagement_rate,
  CASE 
    WHEN sa.platform = 'instagram' THEN ias.followers_count
    WHEN sa.platform = 'youtube' THEN yas.subscriber_count
    WHEN sa.platform = 'tiktok' THEN tas.follower_count
  END as follower_count,
  CASE 
    WHEN sa.platform = 'instagram' THEN ias.total_views
    WHEN sa.platform = 'youtube' THEN yas.total_views
    WHEN sa.platform = 'tiktok' THEN tas.total_views
  END as total_views,
  CASE 
    WHEN sa.platform = 'instagram' THEN ias.profile_picture_url
    WHEN sa.platform = 'youtube' THEN yas.profile_picture_url
    WHEN sa.platform = 'tiktok' THEN tas.profile_picture_url
  END as profile_picture_url,
  CASE 
    WHEN sa.platform = 'instagram' THEN ias.full_name
    WHEN sa.platform = 'youtube' THEN yas.full_name
    WHEN sa.platform = 'tiktok' THEN tas.nickname
  END as display_name
FROM social_accounts sa
LEFT JOIN v_instagram_accounts_summary ias ON sa.platform_user_id = ias.platform_user_id AND sa.platform = 'instagram'
LEFT JOIN v_youtube_accounts_summary yas ON sa.platform_user_id = yas.platform_user_id AND sa.platform = 'youtube'
LEFT JOIN v_tiktok_accounts_summary tas ON sa.platform_user_id = tas.platform_user_id AND sa.platform = 'tiktok'
WHERE sa.status = 'active';