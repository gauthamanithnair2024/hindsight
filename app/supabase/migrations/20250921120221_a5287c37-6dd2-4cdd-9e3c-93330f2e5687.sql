-- Create RLS policies for whitelabel logo uploads to assets bucket

-- Allow super admins to upload files to the assets bucket (specifically whitelabel-logos folder)
CREATE POLICY "Super admins can upload whitelabel logos to assets bucket"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'assets' 
  AND auth.uid() IS NOT NULL
  AND (storage.foldername(name))[1] = 'whitelabel-logos'
  AND EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() AND "SUPER_ADMIN" = true
  )
);

-- Allow super admins to view uploaded whitelabel logos
CREATE POLICY "Super admins can view whitelabel logos in assets bucket"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'assets' 
  AND (storage.foldername(name))[1] = 'whitelabel-logos'
  AND EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() AND "SUPER_ADMIN" = true
  )
);

-- Allow super admins to update/replace whitelabel logos
CREATE POLICY "Super admins can update whitelabel logos in assets bucket"
ON storage.objects
FOR UPDATE
USING (
  bucket_id = 'assets' 
  AND (storage.foldername(name))[1] = 'whitelabel-logos'
  AND EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() AND "SUPER_ADMIN" = true
  )
);

-- Allow super admins to delete whitelabel logos
CREATE POLICY "Super admins can delete whitelabel logos in assets bucket"
ON storage.objects
FOR DELETE
USING (
  bucket_id = 'assets' 
  AND (storage.foldername(name))[1] = 'whitelabel-logos'
  AND EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() AND "SUPER_ADMIN" = true
  )
);