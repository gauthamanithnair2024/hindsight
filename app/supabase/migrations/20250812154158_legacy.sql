-- Fix critical security vulnerability: Restrict feedback visibility to prevent user privacy violations
-- The current SELECT policy allows users to see feedback where user_id IS NULL

-- Drop the overly permissive feedback SELECT policy
DROP POLICY IF EXISTS "Users can view their own feedback" ON feedback;

-- Create a secure policy that only allows users to see their own feedback
CREATE POLICY "Users can view only their own feedback" 
ON feedback 
FOR SELECT 
TO authenticated
USING (auth.uid() = user_id);

-- Create a separate policy for anonymous feedback handling (if needed)
-- Anonymous feedback should only be viewable by admins, not by other users
CREATE POLICY "Service can view anonymous feedback" 
ON feedback 
FOR SELECT 
TO authenticated
USING (user_id IS NULL AND public.is_admin(auth.uid()));

-- Ensure the existing admin and insert policies remain secure
-- ✅ "Admins have full access to feedback" USING (public.is_admin(auth.uid())) - Already secure
-- ✅ "Anyone can submit feedback" FOR INSERT WITH CHECK (true) - Needed for anonymous submissions

-- Add additional safety: ensure user_id is properly set when users submit feedback
-- Update the insert policy to be more restrictive for authenticated users
DROP POLICY IF EXISTS "Anyone can submit feedback" ON feedback;

-- Allow anonymous feedback submission (user_id will be NULL)
CREATE POLICY "Anonymous users can submit feedback" 
ON feedback 
FOR INSERT 
TO anon
WITH CHECK (user_id IS NULL);

-- Require authenticated users to set their own user_id
CREATE POLICY "Authenticated users can submit their own feedback" 
ON feedback 
FOR INSERT 
TO authenticated
WITH CHECK (auth.uid() = user_id);