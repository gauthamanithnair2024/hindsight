-- Fix security warning by setting search_path for the function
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
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = '';