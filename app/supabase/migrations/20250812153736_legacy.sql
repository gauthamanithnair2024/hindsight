-- Fix critical security vulnerability: Restrict subscription data access to authorized users only
-- The current "Edge functions can manage subscriptions" policy with USING (true) is too permissive

-- Drop the overly permissive policy that allows unrestricted access
DROP POLICY IF EXISTS "Edge functions can manage subscriptions" ON user_subscriptions;

-- Create restricted policies for subscription management
-- Only service roles (edge functions with service key) can insert subscriptions
CREATE POLICY "Service roles can insert subscriptions" 
ON user_subscriptions 
FOR INSERT 
TO authenticated
WITH CHECK (public.is_service_role());

-- Only service roles can update subscription status and details
CREATE POLICY "Service roles can update subscriptions" 
ON user_subscriptions 
FOR UPDATE 
TO authenticated
USING (public.is_service_role())
WITH CHECK (public.is_service_role());

-- Only service roles can delete subscriptions (for cleanup/cancellations)
CREATE POLICY "Service roles can delete subscriptions" 
ON user_subscriptions 
FOR DELETE 
TO authenticated
USING (public.is_service_role());

-- Add admin access for customer support
CREATE POLICY "Admins can view all subscriptions" 
ON user_subscriptions 
FOR SELECT 
TO authenticated
USING (public.is_admin(auth.uid()));

-- The existing "Users can view their own subscriptions" policy is already secure
-- USING (auth.uid() = user_id) - no changes needed for this one

-- Add additional safety check: ensure users can only update their own subscription preferences if needed
CREATE POLICY "Users can update their own subscription preferences" 
ON user_subscriptions 
FOR UPDATE 
TO authenticated
USING (auth.uid() = user_id AND public.is_service_role() = false)
WITH CHECK (auth.uid() = user_id AND public.is_service_role() = false);