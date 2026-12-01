-- Create function to automatically set referral_completed to TRUE when origin is not NULL
CREATE OR REPLACE FUNCTION public.update_referral_completed_on_origin()
RETURNS TRIGGER AS $$
BEGIN
  -- If origin is not NULL, set referral_completed to TRUE
  IF NEW.origin IS NOT NULL THEN
    NEW.referral_completed = TRUE;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to run the function on INSERT and UPDATE
CREATE TRIGGER set_referral_completed_on_origin
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_referral_completed_on_origin();

-- Update existing profiles with non-NULL origin to set referral_completed = TRUE
UPDATE public.profiles 
SET referral_completed = TRUE 
WHERE origin IS NOT NULL AND referral_completed = FALSE;