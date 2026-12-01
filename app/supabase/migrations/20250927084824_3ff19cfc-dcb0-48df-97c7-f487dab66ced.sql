-- Deduplicate Instagram posts, keeping only the latest entry per post_id
WITH instagram_duplicates AS (
  SELECT id,
         ROW_NUMBER() OVER (
           PARTITION BY post_id, platform_user_id 
           ORDER BY created_at DESC NULLS LAST
         ) as rn
  FROM public.instagram_posts
)
DELETE FROM public.instagram_posts 
WHERE id IN (
  SELECT id FROM instagram_duplicates WHERE rn > 1
);

-- Deduplicate YouTube posts, keeping only the latest entry per video_id
WITH youtube_duplicates AS (
  SELECT id,
         ROW_NUMBER() OVER (
           PARTITION BY video_id, platform_user_id 
           ORDER BY created_at DESC NULLS LAST
         ) as rn
  FROM public.youtube_posts
)
DELETE FROM public.youtube_posts 
WHERE id IN (
  SELECT id FROM youtube_duplicates WHERE rn > 1
);

-- Deduplicate TikTok posts, keeping only the latest entry per post_id
WITH tiktok_duplicates AS (
  SELECT id,
         ROW_NUMBER() OVER (
           PARTITION BY post_id, platform_user_id 
           ORDER BY created_at DESC NULLS LAST
         ) as rn
  FROM public.tiktok_posts
)
DELETE FROM public.tiktok_posts 
WHERE id IN (
  SELECT id FROM tiktok_duplicates WHERE rn > 1
);

-- Add unique constraints to prevent future duplicates
ALTER TABLE public.instagram_posts 
ADD CONSTRAINT unique_instagram_post_per_account 
UNIQUE (post_id, platform_user_id);

ALTER TABLE public.youtube_posts 
ADD CONSTRAINT unique_youtube_post_per_account 
UNIQUE (video_id, platform_user_id);

ALTER TABLE public.tiktok_posts 
ADD CONSTRAINT unique_tiktok_post_per_account 
UNIQUE (post_id, platform_user_id);