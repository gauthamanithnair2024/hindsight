-- Expose status_text from social_accounts in v_account_summaries for temp/full/failed handling
DROP VIEW IF EXISTS public.v_account_summaries;

CREATE VIEW public.v_account_summaries
WITH (security_invoker = true)
AS
WITH sa_dedup AS (
  SELECT *
  FROM (
    SELECT
      sa.*,
      row_number() OVER (
        PARTITION BY platform, COALESCE(platform_user_id, lower(username))
        ORDER BY updated_at DESC NULLS LAST, created_at DESC
      ) AS rn
    FROM public.social_accounts sa
    WHERE status = 'active'
  ) s
  WHERE rn = 1
),
iad_latest AS (
  SELECT DISTINCT ON (platform_user_id)
    platform_user_id,
    profile_picture_url,
    biography,
    full_name,
    followers_count,
    total_views,
    total_posts,
    engagement_rate,
    created_at,
    updated_at
  FROM public.instagram_account_data
  ORDER BY platform_user_id, created_at DESC NULLS LAST
),
yad_latest AS (
  SELECT DISTINCT ON (platform_user_id)
    platform_user_id,
    profile_picture_url,
    biography,
    full_name,
    subscriber_count,
    total_views,
    total_posts,
    engagement_rate,
    created_at,
    updated_at
  FROM public.youtube_account_data
  ORDER BY platform_user_id, created_at DESC NULLS LAST
),
tad_latest AS (
  SELECT DISTINCT ON (platform_user_id)
    platform_user_id,
    profile_picture_url,
    signature,
    nickname,
    follower_count,
    total_views,
    total_posts,
    engagement_rate,
    created_at,
    updated_at
  FROM public.tiktok_account_data
  ORDER BY platform_user_id, created_at DESC NULLS LAST
)
SELECT
  sa.id AS account_id,
  sa.client_id,
  sa.username,
  sa.platform,
  sa.status,
  sa.created_at AS account_created_at,
  sa.platform_user_id,
  sa.status_text,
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
    WHEN sa.platform = 'instagram' THEN iad.total_views::bigint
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
    WHEN sa.platform = 'youtube' THEN yad.engagement_rate::double precision
    WHEN sa.platform = 'tiktok' THEN tad.engagement_rate
  END AS engagement_rate
FROM sa_dedup sa
LEFT JOIN iad_latest iad ON sa.platform = 'instagram' AND sa.platform_user_id = iad.platform_user_id
LEFT JOIN yad_latest yad ON sa.platform = 'youtube' AND sa.platform_user_id = yad.platform_user_id
LEFT JOIN tad_latest tad ON sa.platform = 'tiktok' AND sa.platform_user_id = tad.platform_user_id;

GRANT SELECT ON public.v_account_summaries TO authenticated;
GRANT ALL ON public.v_account_summaries TO service_role;
REVOKE ALL ON public.v_account_summaries FROM anon;
