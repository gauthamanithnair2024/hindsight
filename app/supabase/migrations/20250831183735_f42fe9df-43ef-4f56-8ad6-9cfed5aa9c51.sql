
-- 1) Optional performance index (helps both backfill and trigger)
CREATE INDEX IF NOT EXISTS idx_instagram_account_data_platform_user_id_created_at
  ON public.instagram_account_data (platform_user_id, created_at);

-- 2) Trigger function to compute new_posts_number from prior snapshot
CREATE OR REPLACE FUNCTION public.compute_instagram_new_posts_number()
RETURNS trigger
LANGUAGE plpgsql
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

-- 3) Create/replace trigger to apply on inserts/updates that affect the relevant fields
DROP TRIGGER IF EXISTS tr_compute_instagram_new_posts_number ON public.instagram_account_data;

CREATE TRIGGER tr_compute_instagram_new_posts_number
BEFORE INSERT OR UPDATE OF total_posts, created_at, platform_user_id, new_posts_number
ON public.instagram_account_data
FOR EACH ROW
EXECUTE FUNCTION public.compute_instagram_new_posts_number();

-- 4) Backfill existing rows where new_posts_number is NULL
WITH diffs AS (
  SELECT
    id,
    GREATEST(
      0,
      COALESCE(total_posts, 0) - COALESCE(
        LAG(total_posts) OVER (PARTITION BY platform_user_id ORDER BY created_at),
        COALESCE(total_posts, 0)
      )
    )::bigint AS computed_new_posts
  FROM public.instagram_account_data
)
UPDATE public.instagram_account_data AS i
SET new_posts_number = d.computed_new_posts
FROM diffs AS d
WHERE i.id = d.id
  AND i.new_posts_number IS NULL;
