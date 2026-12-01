-- Fix critical security issues

-- 1. Add search_path to database functions that are missing it
CREATE OR REPLACE FUNCTION public.detect_account_abuse(check_user_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT COUNT(*) > 10
  FROM public.account_history
  WHERE user_id = check_user_id
    AND created_at > NOW() - INTERVAL '24 hours';
$function$;

CREATE OR REPLACE FUNCTION public.fill_platform_user_id_from_existing()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if new.platform_user_id is null and new.username is not null and new.platform is not null then
    select sa.platform_user_id
      into new.platform_user_id
    from public.social_accounts sa
    where sa.username = new.username
      and sa.platform = new.platform
      and sa.platform_user_id is not null
    order by sa.updated_at desc nulls last, sa.created_at desc nulls last
    limit 1;
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.reject_direct_batch_updates()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Check if the update is coming from DIRECT_BATCH_UPDATE or direct_batch_update
  IF current_setting('app.origin', TRUE) = 'DIRECT_BATCH_UPDATE' OR 
     current_setting('app.origin', TRUE) = 'direct_batch_update' THEN
    RAISE EXCEPTION 'Updates from DIRECT_BATCH_UPDATE origin are not allowed for this table';
  END IF;
  
  -- If not from the rejected origins, allow the operation
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.mark_failed_social_accounts()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  affected_rows integer;
BEGIN
  -- Update records that are more than 1 day old and have NULL platform_user_id
  UPDATE social_accounts
  SET failed = TRUE
  WHERE 
    platform_user_id IS NULL 
    AND created_at < (NOW() - INTERVAL '1 day')
    AND (failed IS NULL OR failed = FALSE);
    
  -- Get the number of affected rows
  GET DIAGNOSTICS affected_rows = ROW_COUNT;
  
  -- Return the number of rows that were updated
  RETURN affected_rows;
END;
$function$;

CREATE OR REPLACE FUNCTION public.backfill_platform_user_ids()
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
-- Normalize helper via inline expressions (strip leading @, trim, lowercase)
with sa_null as (
  select id,
         coalesce(lower(trim(platform)),'') as platform,
         regexp_replace(lower(trim(username)), '^@+', '') as uname_norm
  from public.social_accounts
  where platform_user_id is null
    and username is not null
),
-- Instagram unique map
insta_unique as (
  select regexp_replace(lower(trim(iad.username)), '^@+', '') as uname_norm,
         min(iad.platform_user_id) as platform_user_id
  from public.instagram_account_data iad
  where iad.platform_user_id is not null
  group by 1
  having count(distinct iad.platform_user_id) = 1
),
-- YouTube unique map
yt_unique as (
  select regexp_replace(lower(trim(y.username)), '^@+', '') as uname_norm,
         min(y.platform_user_id) as platform_user_id
  from public.youtube_account_data y
  where y.platform_user_id is not null
  group by 1
  having count(distinct y.platform_user_id) = 1
),
-- TikTok unique map
tt_unique as (
  select regexp_replace(lower(trim(t.username)), '^@+', '') as uname_norm,
         min(t.platform_user_id) as platform_user_id
  from public.tiktok_account_data t
  where t.platform_user_id is not null
  group by 1
  having count(distinct t.platform_user_id) = 1
),
-- Apply Instagram
upd_insta as (
  update public.social_accounts sa
     set platform_user_id = iu.platform_user_id,
         updated_at = now()
  from sa_null s
  join insta_unique iu on iu.uname_norm = s.uname_norm
  where sa.id = s.id
    and (s.platform = '' or s.platform = 'instagram')
  returning 1
),
-- Apply YouTube
upd_yt as (
  update public.social_accounts sa
     set platform_user_id = yu.platform_user_id,
         updated_at = now()
  from sa_null s
  join yt_unique yu on yu.uname_norm = s.uname_norm
  where sa.id = s.id
    and (s.platform = '' or s.platform = 'youtube')
    and sa.platform_user_id is null
  returning 1
),
-- Apply TikTok
upd_tt as (
  update public.social_accounts sa
     set platform_user_id = tu.platform_user_id,
         updated_at = now()
  from sa_null s
  join tt_unique tu on tu.uname_norm = s.uname_norm
  where sa.id = s.id
    and (s.platform = '' or s.platform = 'tiktok')
    and sa.platform_user_id is null
  returning 1
)
select;
$function$;

CREATE OR REPLACE FUNCTION public.auto_assign_platform_tag()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
    platform_tag_id uuid;
    tag_name text;
BEGIN
    -- Determine tag name based on platform
    IF NEW.platform = 'youtube' THEN
        tag_name := 'YouTube';
    ELSIF NEW.platform = 'tiktok' THEN
        tag_name := 'TikTok';
    ELSE
        tag_name := 'Instagram';
    END IF;
    
    -- Get or create the platform tag for this user
    SELECT id INTO platform_tag_id 
    FROM public.tags 
    WHERE user_id = NEW.client_id AND name = tag_name;
    
    -- If tag doesn't exist, create it
    IF platform_tag_id IS NULL THEN
        INSERT INTO public.tags (user_id, name, color)
        VALUES (
            NEW.client_id, 
            tag_name, 
            CASE 
                WHEN NEW.platform = 'youtube' THEN '#FF0000'
                WHEN NEW.platform = 'tiktok' THEN '#FF0050'
                ELSE '#E4405F'
            END
        )
        RETURNING id INTO platform_tag_id;
    END IF;
    
    -- Assign the tag to the account (insert only if not exists)
    INSERT INTO public.account_tags (account_id, tag_id)
    VALUES (NEW.id, platform_tag_id)
    ON CONFLICT DO NOTHING;
    
    RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.normalize_social_accounts_username()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if new.username is not null then
    -- strip leading @ and whitespace, then lowercase
    new.username := lower(regexp_replace(btrim(new.username), '^@+', ''));
  end if;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.normalize_instagram_username()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if new.username is not null then
    new.username := lower(regexp_replace(btrim(new.username), '^@+', ''));
  end if;
  return new;
end;
$function$;

-- 2. Create admin action logging table for security auditing
CREATE TABLE IF NOT EXISTS public.admin_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id uuid NOT NULL,
  action_type text NOT NULL,
  target_user_id uuid,
  details jsonb,
  ip_address inet,
  user_agent text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS on admin actions
ALTER TABLE public.admin_actions ENABLE ROW LEVEL SECURITY;

-- Only admins can view admin actions
CREATE POLICY "Admins can view admin actions" 
ON public.admin_actions 
FOR SELECT 
USING (is_admin(auth.uid()));

-- Service role can insert admin actions
CREATE POLICY "Service can insert admin actions" 
ON public.admin_actions 
FOR INSERT 
WITH CHECK (true);