-- First drop the existing views to avoid column ordering conflicts
DROP VIEW IF EXISTS public.v_account_summaries;
DROP VIEW IF EXISTS public.v_instagram_accounts_summary;
DROP VIEW IF EXISTS public.v_youtube_accounts_summary;
DROP VIEW IF EXISTS public.v_tiktok_accounts_summary;

-- Recreate views with profile pictures and bios included

-- v_instagram_accounts_summary: latest snapshot per platform_user_id
CREATE VIEW public.v_instagram_accounts_summary AS
SELECT DISTINCT ON (iad.platform_user_id)
  iad.id,
  iad.created_at,
  iad.updated_at,
  iad.username,
  iad.full_name,
  iad.biography,
  iad.profile_picture_url,
  iad.followers_count,
  iad.total_posts,
  iad.total_likes,
  iad.total_comments,
  iad.total_views,
  iad.engagement_rate,
  iad.avg_likes,
  iad.avg_comments,
  iad.avg_views,
  iad.platform_user_id,
  iad.origin,
  iad.is_verified,
  iad.is_private,
  iad.business_category
FROM public.instagram_account_data iad
ORDER BY iad.platform_user_id, iad.created_at DESC, iad.updated_at DESC;

-- v_youtube_accounts_summary: latest snapshot per platform_user_id
CREATE VIEW public.v_youtube_accounts_summary AS
SELECT DISTINCT ON (y.platform_user_id)
  y.id,
  y.created_at,
  y.updated_at,
  y.username,
  y.full_name,
  y.biography,
  y.profile_picture_url,
  y.subscriber_count,
  y.total_posts,
  y.total_likes,
  y.total_comments,
  y.total_views,
  y.engagement_rate,
  y.avg_likes,
  y.avg_comments,
  y.avg_views,
  y.platform_user_id,
  y.origin,
  y.short_videos,
  y.long_videos
FROM public.youtube_account_data y
ORDER BY y.platform_user_id, y.created_at DESC, y.updated_at DESC;

-- v_tiktok_accounts_summary: latest snapshot per platform_user_id
CREATE VIEW public.v_tiktok_accounts_summary AS
SELECT DISTINCT ON (t.platform_user_id)
  t.id,
  t.created_at,
  t.updated_at,
  t.username,
  t.nickname,
  t.signature,
  t.profile_picture_url,
  t.avatar_larger,
  t.follower_count,
  t.total_posts,
  t.total_likes,
  t.total_comments,
  t.total_views,
  t.engagement_rate,
  t.platform_user_id
FROM public.tiktok_account_data t
ORDER BY t.platform_user_id, t.created_at DESC, t.updated_at DESC;

-- v_account_summaries: user accounts joined with latest per-platform snapshot including profile pictures & bios
CREATE VIEW public.v_account_summaries AS
WITH latest_ig AS (
  SELECT DISTINCT ON (platform_user_id)
    platform_user_id,
    username,
    full_name,
    biography,
    profile_picture_url,
    followers_count,
    total_posts,
    total_views,
    engagement_rate,
    created_at,
    updated_at
  FROM public.instagram_account_data
  ORDER BY platform_user_id, created_at DESC, updated_at DESC
),
latest_yt AS (
  SELECT DISTINCT ON (platform_user_id)
    platform_user_id,
    username,
    full_name,
    biography,
    profile_picture_url,
    subscriber_count,
    total_posts,
    total_views,
    engagement_rate,
    created_at,
    updated_at
  FROM public.youtube_account_data
  ORDER BY platform_user_id, created_at DESC, updated_at DESC
),
latest_tt AS (
  SELECT DISTINCT ON (platform_user_id)
    platform_user_id,
    username,
    nickname,
    signature,
    profile_picture_url,
    avatar_larger,
    follower_count,
    total_posts,
    total_views,
    engagement_rate,
    created_at,
    updated_at
  FROM public.tiktok_account_data
  ORDER BY platform_user_id, created_at DESC, updated_at DESC
)
SELECT
  sa.id AS account_id,
  sa.client_id,
  sa.username,
  sa.platform,
  sa.status,
  sa.created_at AS account_created_at,
  -- normalize follower count per platform
  CASE 
    WHEN sa.platform = 'instagram' THEN ig.followers_count
    WHEN sa.platform = 'youtube' THEN yt.subscriber_count
    WHEN sa.platform = 'tiktok' THEN tt.follower_count
  END AS follower_count,
  CASE 
    WHEN sa.platform = 'instagram' THEN ig.total_views
    WHEN sa.platform = 'youtube' THEN yt.total_views
    WHEN sa.platform = 'tiktok' THEN tt.total_views
  END AS total_views,
  CASE 
    WHEN sa.platform = 'instagram' THEN ig.total_posts
    WHEN sa.platform = 'youtube' THEN yt.total_posts
    WHEN sa.platform = 'tiktok' THEN tt.total_posts
  END AS total_posts,
  CASE 
    WHEN sa.platform = 'instagram' THEN ig.engagement_rate
    WHEN sa.platform = 'youtube' THEN yt.engagement_rate
    WHEN sa.platform = 'tiktok' THEN tt.engagement_rate
  END AS engagement_rate,
  CASE 
    WHEN sa.platform = 'instagram' THEN ig.profile_picture_url
    WHEN sa.platform = 'youtube' THEN yt.profile_picture_url
    WHEN sa.platform = 'tiktok' THEN COALESCE(tt.avatar_larger, tt.profile_picture_url)
  END AS profile_picture_url,
  CASE 
    WHEN sa.platform = 'instagram' THEN ig.full_name
    WHEN sa.platform = 'youtube' THEN yt.full_name
    WHEN sa.platform = 'tiktok' THEN tt.nickname
  END AS display_name,
  CASE 
    WHEN sa.platform = 'instagram' THEN ig.biography
    WHEN sa.platform = 'youtube' THEN yt.biography
    WHEN sa.platform = 'tiktok' THEN tt.signature
  END AS biography,
  COALESCE(sa.platform_user_id,
    CASE 
      WHEN sa.platform = 'instagram' THEN ig.platform_user_id
      WHEN sa.platform = 'youtube' THEN yt.platform_user_id
      WHEN sa.platform = 'tiktok' THEN tt.platform_user_id
    END
  ) AS platform_user_id
FROM public.social_accounts sa
LEFT JOIN latest_ig ig ON sa.platform = 'instagram' AND sa.platform_user_id = ig.platform_user_id
LEFT JOIN latest_yt yt ON sa.platform = 'youtube' AND sa.platform_user_id = yt.platform_user_id
LEFT JOIN latest_tt tt ON sa.platform = 'tiktok' AND sa.platform_user_id = tt.platform_user_id;