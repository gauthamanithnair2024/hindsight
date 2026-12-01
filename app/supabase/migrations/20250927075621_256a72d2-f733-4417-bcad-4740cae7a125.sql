-- Deduplicate accounts and join only latest platform snapshots to fix inflated stats
CREATE OR REPLACE VIEW public.v_account_summaries AS
WITH sa_dedup AS (
  SELECT s.*
  FROM (
    SELECT sa.*,
      row_number() OVER (
        PARTITION BY sa.platform, COALESCE(sa.platform_user_id, lower(sa.username))
        ORDER BY sa.updated_at DESC NULLS LAST, sa.created_at DESC
      ) AS rn
    FROM public.social_accounts sa
    WHERE sa.status = 'active'
  ) s
  WHERE s.rn = 1
),
iad_latest AS (
  SELECT DISTINCT ON (iad.platform_user_id)
    iad.platform_user_id,
    iad.profile_picture_url,
    iad.biography,
    iad.full_name,
    iad.followers_count,
    iad.total_views,
    iad.total_posts,
    iad.engagement_rate,
    iad.created_at,
    iad.updated_at
  FROM public.instagram_account_data iad
  ORDER BY iad.platform_user_id, iad.created_at DESC NULLS LAST
),
yad_latest AS (
  SELECT DISTINCT ON (yad.platform_user_id)
    yad.platform_user_id,
    yad.profile_picture_url,
    yad.biography,
    yad.full_name,
    yad.subscriber_count,
    yad.total_views,
    yad.total_posts,
    yad.engagement_rate,
    yad.created_at,
    yad.updated_at
  FROM public.youtube_account_data yad
  ORDER BY yad.platform_user_id, yad.created_at DESC NULLS LAST
),
tad_latest AS (
  SELECT DISTINCT ON (tad.platform_user_id)
    tad.platform_user_id,
    tad.profile_picture_url,
    tad.signature,
    tad.nickname,
    tad.follower_count,
    tad.total_views,
    tad.total_posts,
    tad.engagement_rate,
    tad.created_at,
    tad.updated_at
  FROM public.tiktok_account_data tad
  ORDER BY tad.platform_user_id, tad.created_at DESC NULLS LAST
)
SELECT 
  sa.id AS account_id,
  sa.client_id,
  sa.username,
  sa.platform,
  sa.status,
  sa.created_at AS account_created_at,
  sa.platform_user_id,
  CASE 
    WHEN sa.platform = 'instagram' THEN iad.profile_picture_url
    WHEN sa.platform = 'youtube' THEN yad.profile_picture_url
    WHEN sa.platform = 'tiktok' THEN tad.profile_picture_url
  END AS profile_picture_url,
  CASE 
    WHEN sa.platform = 'instagram' THEN iad.biography
    WHEN sa.platform = 'youtube' THEN yad.biography
    WHEN sa.platform = 'tiktok' THEN tad.signature
  END AS biography,
  CASE 
    WHEN sa.platform = 'instagram' THEN iad.full_name
    WHEN sa.platform = 'youtube' THEN yad.full_name
    WHEN sa.platform = 'tiktok' THEN tad.nickname
  END AS display_name,
  CASE 
    WHEN sa.platform = 'instagram' THEN iad.followers_count
    WHEN sa.platform = 'youtube' THEN yad.subscriber_count
    WHEN sa.platform = 'tiktok' THEN tad.follower_count
  END AS follower_count,
  CASE 
    WHEN sa.platform = 'instagram' THEN iad.total_views
    WHEN sa.platform = 'youtube' THEN yad.total_views
    WHEN sa.platform = 'tiktok' THEN tad.total_views
  END AS total_views,
  CASE 
    WHEN sa.platform = 'instagram' THEN iad.total_posts
    WHEN sa.platform = 'youtube' THEN yad.total_posts
    WHEN sa.platform = 'tiktok' THEN tad.total_posts
  END AS total_posts,
  CASE 
    WHEN sa.platform = 'instagram' THEN iad.engagement_rate
    WHEN sa.platform = 'youtube' THEN yad.engagement_rate
    WHEN sa.platform = 'tiktok' THEN tad.engagement_rate
  END AS engagement_rate
FROM sa_dedup sa
LEFT JOIN iad_latest iad ON sa.platform_user_id = iad.platform_user_id AND sa.platform = 'instagram'
LEFT JOIN yad_latest yad ON sa.platform_user_id = yad.platform_user_id AND sa.platform = 'youtube'
LEFT JOIN tad_latest tad ON sa.platform_user_id = tad.platform_user_id AND sa.platform = 'tiktok';