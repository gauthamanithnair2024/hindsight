-- Drop existing triggers if they exist
DROP TRIGGER IF EXISTS trigger_auto_migrate_instagram_posts ON instagram_account_data;
DROP TRIGGER IF EXISTS trigger_auto_migrate_youtube_posts ON youtube_account_data;
DROP TRIGGER IF EXISTS trigger_auto_migrate_tiktok_posts ON tiktok_account_data;

-- Enhanced migration functions with "latest wins" deduplication
CREATE OR REPLACE FUNCTION public.migrate_instagram_posts_from_json(account_record_id uuid, account_platform_user_id text, posts_json jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  post_record JSONB;
  post_date timestamptz;
BEGIN
  -- Skip if posts_json is null or empty
  IF posts_json IS NULL OR jsonb_array_length(posts_json) = 0 THEN
    RETURN;
  END IF;

  FOR post_record IN 
    SELECT jsonb_array_elements(posts_json)
  LOOP
    -- Handle different date formats with error handling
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
    
    -- Insert with "latest wins" deduplication
    INSERT INTO instagram_posts (
      account_data_id, platform_user_id, post_id, shortcode,
      created_time, likes, comments, views, engagement, is_video_post,
      url, caption, day, month, year, hour, weekday, created_at
    ) VALUES (
      account_record_id,
      account_platform_user_id,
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
      COALESCE(post_record->>'weekday', to_char(post_date, 'Day')),
      now()
    ) 
    ON CONFLICT (account_data_id, post_id) 
    DO UPDATE SET
      shortcode = EXCLUDED.shortcode,
      created_time = EXCLUDED.created_time,
      likes = EXCLUDED.likes,
      comments = EXCLUDED.comments,
      views = EXCLUDED.views,
      engagement = EXCLUDED.engagement,
      is_video_post = EXCLUDED.is_video_post,
      url = EXCLUDED.url,
      caption = EXCLUDED.caption,
      day = EXCLUDED.day,
      month = EXCLUDED.month,
      year = EXCLUDED.year,
      hour = EXCLUDED.hour,
      weekday = EXCLUDED.weekday,
      created_at = now()
    WHERE instagram_posts.created_at < EXCLUDED.created_at;
  END LOOP;
END;
$$;

-- Enhanced YouTube migration function
CREATE OR REPLACE FUNCTION public.migrate_youtube_posts_from_json(account_record_id bigint, account_platform_user_id text, posts_json jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  post_record JSONB;
  post_date timestamptz;
BEGIN
  -- Skip if posts_json is null or empty
  IF posts_json IS NULL OR jsonb_array_length(posts_json) = 0 THEN
    RETURN;
  END IF;

  FOR post_record IN 
    SELECT jsonb_array_elements(posts_json)
  LOOP
    -- Handle different date formats with error handling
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
    
    -- Insert with "latest wins" deduplication
    INSERT INTO youtube_posts (
      account_data_id, platform_user_id, video_id, title,
      published_at, views, likes, comments, engagement, duration_seconds,
      is_short, url, description, day, month, year, hour, weekday, created_at
    ) VALUES (
      account_record_id,
      account_platform_user_id,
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
      COALESCE(post_record->>'weekday', to_char(post_date, 'Day')),
      now()
    ) 
    ON CONFLICT (account_data_id, video_id) 
    DO UPDATE SET
      title = EXCLUDED.title,
      published_at = EXCLUDED.published_at,
      views = EXCLUDED.views,
      likes = EXCLUDED.likes,
      comments = EXCLUDED.comments,
      engagement = EXCLUDED.engagement,
      duration_seconds = EXCLUDED.duration_seconds,
      is_short = EXCLUDED.is_short,
      url = EXCLUDED.url,
      description = EXCLUDED.description,
      day = EXCLUDED.day,
      month = EXCLUDED.month,
      year = EXCLUDED.year,
      hour = EXCLUDED.hour,
      weekday = EXCLUDED.weekday,
      created_at = now()
    WHERE youtube_posts.created_at < EXCLUDED.created_at;
  END LOOP;
END;
$$;

-- Enhanced TikTok migration function
CREATE OR REPLACE FUNCTION public.migrate_tiktok_posts_from_json(account_record_id uuid, account_platform_user_id text, posts_json jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  post_record JSONB;
  post_date timestamptz;
BEGIN
  -- Skip if posts_json is null or empty
  IF posts_json IS NULL OR jsonb_array_length(posts_json) = 0 THEN
    RETURN;
  END IF;

  FOR post_record IN 
    SELECT jsonb_array_elements(posts_json)
  LOOP
    -- Handle different date formats with error handling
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
    
    -- Insert with "latest wins" deduplication
    INSERT INTO tiktok_posts (
      account_data_id, platform_user_id, post_id,
      created_time, views, likes, comments, shares, engagement,
      duration_seconds, url, description, day, month, year, hour, weekday, created_at
    ) VALUES (
      account_record_id,
      account_platform_user_id,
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
      COALESCE(post_record->>'weekday', to_char(post_date, 'Day')),
      now()
    ) 
    ON CONFLICT (account_data_id, post_id) 
    DO UPDATE SET
      created_time = EXCLUDED.created_time,
      views = EXCLUDED.views,
      likes = EXCLUDED.likes,
      comments = EXCLUDED.comments,
      shares = EXCLUDED.shares,
      engagement = EXCLUDED.engagement,
      duration_seconds = EXCLUDED.duration_seconds,
      url = EXCLUDED.url,
      description = EXCLUDED.description,
      day = EXCLUDED.day,
      month = EXCLUDED.month,
      year = EXCLUDED.year,
      hour = EXCLUDED.hour,
      weekday = EXCLUDED.weekday,
      created_at = now()
    WHERE tiktok_posts.created_at < EXCLUDED.created_at;
  END LOOP;
END;
$$;

-- Trigger function to handle Instagram account updates
CREATE OR REPLACE FUNCTION public.auto_migrate_instagram_posts()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only process if raw_posts_json actually changed and is not null
  IF OLD.raw_posts_json IS DISTINCT FROM NEW.raw_posts_json AND NEW.raw_posts_json IS NOT NULL THEN
    BEGIN
      -- Call the migration function with error handling
      PERFORM migrate_instagram_posts_from_json(NEW.id, NEW.platform_user_id, NEW.raw_posts_json);
    EXCEPTION WHEN OTHERS THEN
      -- Log error but don't block the update
      RAISE WARNING 'Failed to migrate Instagram posts for account %: %', NEW.platform_user_id, SQLERRM;
    END;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Trigger function to handle YouTube account updates
CREATE OR REPLACE FUNCTION public.auto_migrate_youtube_posts()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only process if raw_posts_json actually changed and is not null
  IF OLD.raw_posts_json IS DISTINCT FROM NEW.raw_posts_json AND NEW.raw_posts_json IS NOT NULL THEN
    BEGIN
      -- Call the migration function with error handling
      PERFORM migrate_youtube_posts_from_json(NEW.id, NEW.platform_user_id, NEW.raw_posts_json);
    EXCEPTION WHEN OTHERS THEN
      -- Log error but don't block the update
      RAISE WARNING 'Failed to migrate YouTube posts for account %: %', NEW.platform_user_id, SQLERRM;
    END;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Trigger function to handle TikTok account updates
CREATE OR REPLACE FUNCTION public.auto_migrate_tiktok_posts()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only process if raw_posts_json actually changed and is not null
  IF OLD.raw_posts_json IS DISTINCT FROM NEW.raw_posts_json AND NEW.raw_posts_json IS NOT NULL THEN
    BEGIN
      -- Call the migration function with error handling
      PERFORM migrate_tiktok_posts_from_json(NEW.id, NEW.platform_user_id, NEW.raw_posts_json);
    EXCEPTION WHEN OTHERS THEN
      -- Log error but don't block the update
      RAISE WARNING 'Failed to migrate TikTok posts for account %: %', NEW.platform_user_id, SQLERRM;
    END;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create triggers on account data tables
CREATE TRIGGER trigger_auto_migrate_instagram_posts
  AFTER UPDATE ON instagram_account_data
  FOR EACH ROW
  EXECUTE FUNCTION auto_migrate_instagram_posts();

CREATE TRIGGER trigger_auto_migrate_youtube_posts
  AFTER UPDATE ON youtube_account_data
  FOR EACH ROW
  EXECUTE FUNCTION auto_migrate_youtube_posts();

CREATE TRIGGER trigger_auto_migrate_tiktok_posts
  AFTER UPDATE ON tiktok_account_data
  FOR EACH ROW
  EXECUTE FUNCTION auto_migrate_tiktok_posts();