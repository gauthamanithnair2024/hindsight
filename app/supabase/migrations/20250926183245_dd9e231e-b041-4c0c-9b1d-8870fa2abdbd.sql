-- Fix the account summaries view to get only the latest data for each account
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
    WHEN sa.platform = 'instagram' THEN ias_latest.total_posts
    WHEN sa.platform = 'youtube' THEN yas_latest.total_posts  
    WHEN sa.platform = 'tiktok' THEN tas_latest.total_posts
  END as total_posts,
  CASE 
    WHEN sa.platform = 'instagram' THEN ias_latest.engagement_rate
    WHEN sa.platform = 'youtube' THEN yas_latest.engagement_rate
    WHEN sa.platform = 'tiktok' THEN tas_latest.engagement_rate
  END as engagement_rate,
  CASE 
    WHEN sa.platform = 'instagram' THEN ias_latest.followers_count
    WHEN sa.platform = 'youtube' THEN yas_latest.subscriber_count
    WHEN sa.platform = 'tiktok' THEN tas_latest.follower_count
  END as follower_count,
  CASE 
    WHEN sa.platform = 'instagram' THEN ias_latest.total_views
    WHEN sa.platform = 'youtube' THEN yas_latest.total_views
    WHEN sa.platform = 'tiktok' THEN tas_latest.total_views
  END as total_views,
  CASE 
    WHEN sa.platform = 'instagram' THEN ias_latest.profile_picture_url
    WHEN sa.platform = 'youtube' THEN yas_latest.profile_picture_url
    WHEN sa.platform = 'tiktok' THEN tas_latest.profile_picture_url
  END as profile_picture_url,
  CASE 
    WHEN sa.platform = 'instagram' THEN ias_latest.full_name
    WHEN sa.platform = 'youtube' THEN yas_latest.full_name
    WHEN sa.platform = 'tiktok' THEN tas_latest.nickname
  END as display_name
FROM social_accounts sa
-- Get latest Instagram data for each platform_user_id
LEFT JOIN (
  SELECT DISTINCT ON (platform_user_id) 
    platform_user_id, followers_count, total_posts, total_views, engagement_rate, 
    profile_picture_url, full_name, created_at
  FROM instagram_account_data 
  WHERE platform_user_id IS NOT NULL
  ORDER BY platform_user_id, created_at DESC
) ias_latest ON sa.platform_user_id = ias_latest.platform_user_id AND sa.platform = 'instagram'
-- Get latest YouTube data for each platform_user_id  
LEFT JOIN (
  SELECT DISTINCT ON (platform_user_id)
    platform_user_id, subscriber_count, total_posts, total_views, engagement_rate,
    profile_picture_url, full_name, created_at
  FROM youtube_account_data
  WHERE platform_user_id IS NOT NULL
  ORDER BY platform_user_id, created_at DESC
) yas_latest ON sa.platform_user_id = yas_latest.platform_user_id AND sa.platform = 'youtube'
-- Get latest TikTok data for each platform_user_id
LEFT JOIN (
  SELECT DISTINCT ON (platform_user_id)
    platform_user_id, follower_count, total_posts, total_views, engagement_rate,
    profile_picture_url, nickname, created_at
  FROM tiktok_account_data
  WHERE platform_user_id IS NOT NULL
  ORDER BY platform_user_id, created_at DESC
) tas_latest ON sa.platform_user_id = tas_latest.platform_user_id AND sa.platform = 'tiktok'
WHERE sa.status = 'active';