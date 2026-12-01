-- Allow anonymous users to view active whitelabel configs for branding on public pages
CREATE POLICY "Anonymous users can view active whitelabel configs for branding"
ON public.whitelabel_configs
FOR SELECT
TO anon
USING (is_active = true);