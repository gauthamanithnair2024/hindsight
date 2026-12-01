-- Add origin column to profiles table to track whitelabel origin
ALTER TABLE public.profiles 
ADD COLUMN origin TEXT;

-- Update the handle_new_user function to set origin from user metadata
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, origin)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.raw_user_meta_data->>'origin'
  );
  RETURN NEW;
END;
$$;