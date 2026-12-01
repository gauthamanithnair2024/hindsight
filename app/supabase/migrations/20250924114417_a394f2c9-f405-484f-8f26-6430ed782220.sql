-- Create function to auto-populate platform_user_id from existing entries
CREATE OR REPLACE FUNCTION public.auto_populate_platform_user_id()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  existing_platform_user_id text;
BEGIN
  -- Only process if platform_user_id is null but platform and username are present
  IF NEW.platform_user_id IS NULL AND NEW.platform IS NOT NULL AND NEW.username IS NOT NULL THEN
    -- Search for an existing entry with same username and platform that has platform_user_id
    SELECT platform_user_id 
    INTO existing_platform_user_id
    FROM public.social_accounts 
    WHERE LOWER(username) = LOWER(NEW.username) 
      AND platform = NEW.platform 
      AND platform_user_id IS NOT NULL
      AND status = 'active'
    LIMIT 1;
    
    -- If found, copy the platform_user_id
    IF existing_platform_user_id IS NOT NULL THEN
      NEW.platform_user_id := existing_platform_user_id;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$function$;

-- Create trigger to run before insert on social_accounts
CREATE TRIGGER auto_populate_platform_user_id_trigger
  BEFORE INSERT ON public.social_accounts
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_populate_platform_user_id();