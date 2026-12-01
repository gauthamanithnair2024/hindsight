-- Phase 1: Create separate posts tables for better performance
CREATE TABLE IF NOT EXISTS instagram_posts (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  account_data_id uuid REFERENCES instagram_account_data(id) ON DELETE CASCADE,
  platform_user_id text NOT NULL,
  post_id text NOT NULL,
  shortcode text,
  created_time timestamptz,
  likes integer DEFAULT 0,
  comments integer DEFAULT 0,
  views integer DEFAULT 0,
  engagement numeric DEFAULT 0,
  is_video_post boolean DEFAULT false,
  url text,
  caption text,
  day integer,
  month integer,
  year integer,
  hour integer,
  weekday text,
  created_at timestamptz DEFAULT now(),
  UNIQUE(account_data_id, post_id)
);

CREATE TABLE IF NOT EXISTS youtube_posts (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  account_data_id bigint REFERENCES youtube_account_data(id) ON DELETE CASCADE,
  platform_user_id text NOT NULL,
  video_id text NOT NULL,
  title text,
  published_at timestamptz,
  views bigint DEFAULT 0,
  likes bigint DEFAULT 0,
  comments bigint DEFAULT 0,
  engagement numeric DEFAULT 0,
  duration_seconds integer,
  is_short boolean DEFAULT false,
  url text,
  description text,
  day integer,
  month integer,
  year integer,
  hour integer,
  weekday text,
  created_at timestamptz DEFAULT now(),
  UNIQUE(account_data_id, video_id)
);

CREATE TABLE IF NOT EXISTS tiktok_posts (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  account_data_id uuid REFERENCES tiktok_account_data(id) ON DELETE CASCADE,
  platform_user_id text NOT NULL,
  post_id text NOT NULL,
  created_time timestamptz,
  views bigint DEFAULT 0,
  likes bigint DEFAULT 0,
  comments bigint DEFAULT 0,
  shares bigint DEFAULT 0,
  engagement numeric DEFAULT 0,
  duration_seconds integer,
  url text,
  description text,
  day integer,
  month integer,
  year integer,
  hour integer,
  weekday text,
  created_at timestamptz DEFAULT now(),
  UNIQUE(account_data_id, post_id)
);

-- Phase 2: Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_instagram_posts_platform_user_id ON instagram_posts(platform_user_id);
CREATE INDEX IF NOT EXISTS idx_instagram_posts_created_time ON instagram_posts(created_time DESC);
CREATE INDEX IF NOT EXISTS idx_instagram_posts_engagement ON instagram_posts(engagement DESC);
CREATE INDEX IF NOT EXISTS idx_instagram_posts_account_data_id ON instagram_posts(account_data_id);

CREATE INDEX IF NOT EXISTS idx_youtube_posts_platform_user_id ON youtube_posts(platform_user_id);
CREATE INDEX IF NOT EXISTS idx_youtube_posts_published_at ON youtube_posts(published_at DESC);
CREATE INDEX IF NOT EXISTS idx_youtube_posts_engagement ON youtube_posts(engagement DESC);
CREATE INDEX IF NOT EXISTS idx_youtube_posts_account_data_id ON youtube_posts(account_data_id);

CREATE INDEX IF NOT EXISTS idx_tiktok_posts_platform_user_id ON tiktok_posts(platform_user_id);
CREATE INDEX IF NOT EXISTS idx_tiktok_posts_created_time ON tiktok_posts(created_time DESC);
CREATE INDEX IF NOT EXISTS idx_tiktok_posts_engagement ON tiktok_posts(engagement DESC);
CREATE INDEX IF NOT EXISTS idx_tiktok_posts_account_data_id ON tiktok_posts(account_data_id);

-- Phase 3: Create migration function to extract existing raw_posts_json
CREATE OR REPLACE FUNCTION migrate_raw_posts_to_tables()
RETURNS void 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  account_record RECORD;
  post_record JSONB;
  post_date timestamptz;
BEGIN
  -- Process Instagram accounts
  FOR account_record IN 
    SELECT id, platform_user_id, raw_posts_json 
    FROM instagram_account_data 
    WHERE raw_posts_json IS NOT NULL AND jsonb_array_length(raw_posts_json) > 0
  LOOP
    FOR post_record IN 
      SELECT jsonb_array_elements(account_record.raw_posts_json)
    LOOP
      -- Handle different date formats
      BEGIN
        post_date := CASE 
          WHEN post_record->>'created_at' ~ '^\d+$' THEN 
            to_timestamp((post_record->>'created_at')::bigint)
          ELSE 
            (post_record->>'created_at')::timestamptz
        END;
      EXCEPTION WHEN OTHERS THEN
        post_date := now();
      END;
      
      INSERT INTO instagram_posts (
        account_data_id, platform_user_id, post_id, shortcode,
        created_time, likes, comments, views, engagement, is_video_post,
        url, caption, day, month, year, hour, weekday
      ) VALUES (
        account_record.id,
        account_record.platform_user_id,
        COALESCE(post_record->>'id', post_record->>'shortcode', gen_random_uuid()::text),
        post_record->>'shortcode',
        post_date,
        COALESCE((post_record->>'likes')::integer, 0),
        COALESCE((post_record->>'comments')::integer, 0),
        COALESCE((post_record->>'views')::integer, 0),
        COALESCE((post_record->>'engagement')::numeric, 0),
        COALESCE((post_record->>'is_video_post')::boolean, false),
        post_record->>'url',
        post_record->>'caption',
        COALESCE((post_record->>'day')::integer, EXTRACT(day FROM post_date)::integer),
        COALESCE((post_record->>'month')::integer, EXTRACT(month FROM post_date)::integer),
        COALESCE((post_record->>'year')::integer, EXTRACT(year FROM post_date)::integer),
        COALESCE((post_record->>'hour')::integer, EXTRACT(hour FROM post_date)::integer),
        COALESCE(post_record->>'weekday', to_char(post_date, 'Day'))
      ) ON CONFLICT (account_data_id, post_id) DO NOTHING;
    END LOOP;
  END LOOP;

  -- Process YouTube accounts
  FOR account_record IN 
    SELECT id, platform_user_id, raw_posts_json 
    FROM youtube_account_data 
    WHERE raw_posts_json IS NOT NULL AND jsonb_array_length(raw_posts_json) > 0
  LOOP
    FOR post_record IN 
      SELECT jsonb_array_elements(account_record.raw_posts_json)
    LOOP
      BEGIN
        post_date := CASE 
          WHEN post_record->>'published_at' ~ '^\d+$' THEN 
            to_timestamp((post_record->>'published_at')::bigint)
          ELSE 
            (post_record->>'published_at')::timestamptz
        END;
      EXCEPTION WHEN OTHERS THEN
        post_date := now();
      END;
      
      INSERT INTO youtube_posts (
        account_data_id, platform_user_id, video_id, title,
        published_at, views, likes, comments, engagement, duration_seconds,
        is_short, url, description, day, month, year, hour, weekday
      ) VALUES (
        account_record.id,
        account_record.platform_user_id,
        COALESCE(post_record->>'id', post_record->>'video_id', gen_random_uuid()::text),
        post_record->>'title',
        post_date,
        COALESCE((post_record->>'views')::bigint, 0),
        COALESCE((post_record->>'likes')::bigint, 0),
        COALESCE((post_record->>'comments')::bigint, 0),
        COALESCE((post_record->>'engagement')::numeric, 0),
        COALESCE((post_record->>'duration_seconds')::integer, 0),
        COALESCE((post_record->>'is_short')::boolean, false),
        post_record->>'url',
        post_record->>'description',
        COALESCE((post_record->>'day')::integer, EXTRACT(day FROM post_date)::integer),
        COALESCE((post_record->>'month')::integer, EXTRACT(month FROM post_date)::integer),
        COALESCE((post_record->>'year')::integer, EXTRACT(year FROM post_date)::integer),
        COALESCE((post_record->>'hour')::integer, EXTRACT(hour FROM post_date)::integer),
        COALESCE(post_record->>'weekday', to_char(post_date, 'Day'))
      ) ON CONFLICT (account_data_id, video_id) DO NOTHING;
    END LOOP;
  END LOOP;

  -- Process TikTok accounts
  FOR account_record IN 
    SELECT id, platform_user_id, raw_posts_json 
    FROM tiktok_account_data 
    WHERE raw_posts_json IS NOT NULL AND jsonb_array_length(raw_posts_json) > 0
  LOOP
    FOR post_record IN 
      SELECT jsonb_array_elements(account_record.raw_posts_json)
    LOOP
      BEGIN
        post_date := CASE 
          WHEN post_record->>'created_at' ~ '^\d+$' THEN 
            to_timestamp((post_record->>'created_at')::bigint)
          ELSE 
            (post_record->>'created_at')::timestamptz
        END;
      EXCEPTION WHEN OTHERS THEN
        post_date := now();
      END;
      
      INSERT INTO tiktok_posts (
        account_data_id, platform_user_id, post_id,
        created_time, views, likes, comments, shares, engagement,
        duration_seconds, url, description, day, month, year, hour, weekday
      ) VALUES (
        account_record.id,
        account_record.platform_user_id,
        COALESCE(post_record->>'id', post_record->>'post_id', gen_random_uuid()::text),
        post_date,
        COALESCE((post_record->>'views')::bigint, 0),
        COALESCE((post_record->>'likes')::bigint, 0),
        COALESCE((post_record->>'comments')::bigint, 0),
        COALESCE((post_record->>'shares')::bigint, 0),
        COALESCE((post_record->>'engagement')::numeric, 0),
        COALESCE((post_record->>'duration_seconds')::integer, 0),
        post_record->>'url',
        post_record->>'description',
        COALESCE((post_record->>'day')::integer, EXTRACT(day FROM post_date)::integer),
        COALESCE((post_record->>'month')::integer, EXTRACT(month FROM post_date)::integer),
        COALESCE((post_record->>'year')::integer, EXTRACT(year FROM post_date)::integer),
        COALESCE((post_record->>'hour')::integer, EXTRACT(hour FROM post_date)::integer),
        COALESCE(post_record->>'weekday', to_char(post_date, 'Day'))
      ) ON CONFLICT (account_data_id, post_id) DO NOTHING;
    END LOOP;
  END LOOP;
END;
$$;

-- Phase 4: Create optimized views without heavy JSON fields
CREATE OR REPLACE VIEW v_instagram_accounts_summary AS
SELECT 
  id, platform_user_id, username, full_name, profile_picture_url,
  followers_count, total_posts, total_likes, total_comments, total_views,
  engagement_rate, avg_likes, avg_comments, avg_views, is_verified,
  is_private, biography, business_category,
  created_at, updated_at, origin
FROM instagram_account_data;

CREATE OR REPLACE VIEW v_youtube_accounts_summary AS
SELECT 
  id, platform_user_id, username, full_name, profile_picture_url,
  subscriber_count, total_posts, total_likes, total_comments, total_views,
  engagement_rate, avg_likes, avg_comments, avg_views, biography,
  short_videos, long_videos, created_at, updated_at, origin
FROM youtube_account_data;

CREATE OR REPLACE VIEW v_tiktok_accounts_summary AS
SELECT 
  id, platform_user_id, username, nickname, profile_picture_url,
  follower_count, total_posts, total_likes, total_comments, total_views,
  engagement_rate, avg_likes, avg_comments, avg_views, verified,
  is_private, signature, created_at, updated_at
FROM tiktok_account_data;

-- Phase 5: Create comprehensive account summaries view
CREATE OR REPLACE VIEW v_account_summaries AS
SELECT 
  sa.id as account_id,
  sa.username,
  sa.platform,
  sa.client_id,
  sa.status,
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

-- Phase 6: Enable RLS on new tables
ALTER TABLE instagram_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE youtube_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE tiktok_posts ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for posts tables
CREATE POLICY "Users can view their own instagram posts" 
ON instagram_posts FOR SELECT 
USING (
  platform_user_id IN (
    SELECT platform_user_id FROM social_accounts 
    WHERE client_id = auth.uid() AND status = 'active'
  )
);

CREATE POLICY "Admins can view all instagram posts" 
ON instagram_posts FOR SELECT 
USING (is_admin(auth.uid()));

CREATE POLICY "Service can manage instagram posts" 
ON instagram_posts FOR ALL 
USING (true)
WITH CHECK (true);

CREATE POLICY "Users can view their own youtube posts" 
ON youtube_posts FOR SELECT 
USING (
  platform_user_id IN (
    SELECT platform_user_id FROM social_accounts 
    WHERE client_id = auth.uid() AND status = 'active'
  )
);

CREATE POLICY "Admins can view all youtube posts" 
ON youtube_posts FOR SELECT 
USING (is_admin(auth.uid()));

CREATE POLICY "Service can manage youtube posts" 
ON youtube_posts FOR ALL 
USING (true)
WITH CHECK (true);

CREATE POLICY "Users can view their own tiktok posts" 
ON tiktok_posts FOR SELECT 
USING (
  platform_user_id IN (
    SELECT platform_user_id FROM social_accounts 
    WHERE client_id = auth.uid() AND status = 'active'
  )
);

CREATE POLICY "Admins can view all tiktok posts" 
ON tiktok_posts FOR SELECT 
USING (is_admin(auth.uid()));

CREATE POLICY "Service can manage tiktok posts" 
ON tiktok_posts FOR ALL 
USING (true)
WITH CHECK (true);