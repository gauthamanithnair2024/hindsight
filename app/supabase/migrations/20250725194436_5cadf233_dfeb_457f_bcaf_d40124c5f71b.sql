-- Create function to automatically assign platform tags
CREATE OR REPLACE FUNCTION public.auto_assign_platform_tag()
RETURNS TRIGGER AS $$
DECLARE
    platform_tag_id UUID;
    tag_name TEXT;
BEGIN
    -- Determine tag name based on platform
    IF NEW.platform = 'youtube' THEN
        tag_name := 'YouTube';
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger to auto-assign platform tags when accounts are inserted
CREATE TRIGGER auto_assign_platform_tag_trigger
    AFTER INSERT ON public.social_accounts
    FOR EACH ROW
    EXECUTE FUNCTION public.auto_assign_platform_tag();

-- Create trigger to handle platform changes (if account platform is updated)
CREATE TRIGGER auto_assign_platform_tag_on_update_trigger
    AFTER UPDATE OF platform ON public.social_accounts
    FOR EACH ROW
    WHEN (OLD.platform IS DISTINCT FROM NEW.platform)
    EXECUTE FUNCTION public.auto_assign_platform_tag();