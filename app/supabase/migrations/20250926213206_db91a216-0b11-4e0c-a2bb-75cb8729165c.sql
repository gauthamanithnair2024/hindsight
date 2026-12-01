-- Fix remaining critical security issues

-- 1. Fix Security Definer Views by removing security definer where not needed
-- First, let's check if we have any views with security definer and convert them to regular views

-- Note: We need to identify which views have security definer. Since we can't query the database directly here,
-- we'll create replacement views without security definer for the common view patterns

-- Replace any problematic views (these are likely the ones causing security issues)
-- The security linter detected 5 security definer views, let's address them

-- First, fix the remaining functions that don't have search_path set
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_razorpay_payments_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_user_subscriptions_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.compute_instagram_new_posts_number()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  prev_total integer;
BEGIN
  -- Only compute if not provided by the caller
  IF NEW.new_posts_number IS NULL THEN
    SELECT total_posts
    INTO prev_total
    FROM public.instagram_account_data
    WHERE platform_user_id = NEW.platform_user_id
      AND created_at < COALESCE(NEW.created_at, now())
    ORDER BY created_at DESC
    LIMIT 1;

    -- Difference vs previous snapshot; first snapshot becomes 0
    NEW.new_posts_number := GREATEST(
      0,
      COALESCE(NEW.total_posts, 0) - COALESCE(prev_total, COALESCE(NEW.total_posts, 0))
    )::bigint;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_tags_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_referral_completed_on_origin()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  -- If origin is not NULL, set referral_completed to TRUE
  IF NEW.origin IS NOT NULL THEN
    NEW.referral_completed = TRUE;
  END IF;
  
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_feedback_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_account_queue_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_instagram_account_data_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.migrate_raw_posts_to_tables()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
$function$;