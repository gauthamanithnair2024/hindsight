-- Drop and recreate the problematic view to fix ambiguous column references
DROP VIEW IF EXISTS v_account_summaries CASCADE;

CREATE VIEW v_account_summaries AS
SELECT 
  sa.id as account_id,
  sa.client_id,
  sa.username,
  sa.platform,
  sa.status,
  sa.created_at as account_created_at,
  sa.platform_user_id,
  CASE 
    WHEN sa.platform = 'instagram' THEN iad.profile_picture_url
    WHEN sa.platform = 'youtube' THEN yad.profile_picture_url  
    WHEN sa.platform = 'tiktok' THEN tad.profile_picture_url
  END as profile_picture_url,
  CASE 
    WHEN sa.platform = 'instagram' THEN iad.biography
    WHEN sa.platform = 'youtube' THEN yad.biography
    WHEN sa.platform = 'tiktok' THEN tad.signature
  END as biography,
  CASE 
    WHEN sa.platform = 'instagram' THEN iad.full_name
    WHEN sa.platform = 'youtube' THEN yad.full_name
    WHEN sa.platform = 'tiktok' THEN tad.nickname
  END as display_name,
  CASE 
    WHEN sa.platform = 'instagram' THEN iad.followers_count
    WHEN sa.platform = 'youtube' THEN yad.subscriber_count
    WHEN sa.platform = 'tiktok' THEN tad.follower_count
  END as follower_count,
  CASE 
    WHEN sa.platform = 'instagram' THEN iad.total_views
    WHEN sa.platform = 'youtube' THEN yad.total_views
    WHEN sa.platform = 'tiktok' THEN tad.total_views
  END as total_views,
  CASE 
    WHEN sa.platform = 'instagram' THEN iad.total_posts
    WHEN sa.platform = 'youtube' THEN yad.total_posts
    WHEN sa.platform = 'tiktok' THEN tad.total_posts
  END as total_posts,
  CASE 
    WHEN sa.platform = 'instagram' THEN iad.engagement_rate
    WHEN sa.platform = 'youtube' THEN yad.engagement_rate
    WHEN sa.platform = 'tiktok' THEN tad.engagement_rate
  END as engagement_rate
FROM social_accounts sa
LEFT JOIN instagram_account_data iad ON sa.platform_user_id = iad.platform_user_id AND sa.platform = 'instagram'
LEFT JOIN youtube_account_data yad ON sa.platform_user_id = yad.platform_user_id AND sa.platform = 'youtube'  
LEFT JOIN tiktok_account_data tad ON sa.platform_user_id = tad.platform_user_id AND sa.platform = 'tiktok';