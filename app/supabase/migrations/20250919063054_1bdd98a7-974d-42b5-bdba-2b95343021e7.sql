-- Fix security issue with account_processing_queue table RLS policies
-- Drop existing policies
DROP POLICY IF EXISTS "Admins can view all queue items" ON public.account_processing_queue;
DROP POLICY IF EXISTS "Service role can manage queue items" ON public.account_processing_queue;
DROP POLICY IF EXISTS "Users can view their own queue items" ON public.account_processing_queue;

-- Create secure policies with proper role restrictions
-- Admin policy - only for authenticated admin users
CREATE POLICY "Admins can view all queue items" 
ON public.account_processing_queue 
FOR SELECT 
TO authenticated
USING (is_admin(auth.uid()));

-- Service role policy - only for service role operations
CREATE POLICY "Service role can manage queue items" 
ON public.account_processing_queue 
FOR ALL 
TO service_role
USING (true)
WITH CHECK (true);

-- User policy - only for authenticated users viewing their own items
CREATE POLICY "Users can view their own queue items" 
ON public.account_processing_queue 
FOR SELECT 
TO authenticated
USING (auth.uid() = user_id);

-- Add explicit deny policy for unauthenticated users
CREATE POLICY "Deny access to unauthenticated users"
ON public.account_processing_queue
FOR ALL
TO anon
USING (false)
WITH CHECK (false);