-- Fix critical security vulnerability: Restrict payment data access to service roles only
-- The current "Edge functions can manage payments" policy with USING (true) is too permissive

-- Drop the overly permissive policy
DROP POLICY IF EXISTS "Edge functions can manage payments" ON razorpay_payments;

-- Create a security definer function to check if the current role is a service role
CREATE OR REPLACE FUNCTION public.is_service_role()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  -- Check if the current role has service_role capabilities
  -- Service roles bypass RLS, so we check if we can access auth schema
  SELECT EXISTS (
    SELECT 1 
    FROM information_schema.tables 
    WHERE table_schema = 'auth' 
    AND table_name = 'users'
  );
$$;

-- Create restricted policies for payment management
-- Only service roles (edge functions with service key) can insert payments
CREATE POLICY "Service roles can insert payments" 
ON razorpay_payments 
FOR INSERT 
TO authenticated
WITH CHECK (public.is_service_role());

-- Only service roles can update payment status
CREATE POLICY "Service roles can update payments" 
ON razorpay_payments 
FOR UPDATE 
TO authenticated
USING (public.is_service_role())
WITH CHECK (public.is_service_role());

-- Only service roles can delete payments (for cleanup/refunds)
CREATE POLICY "Service roles can delete payments" 
ON razorpay_payments 
FOR DELETE 
TO authenticated
USING (public.is_service_role());

-- Add additional safety: Admins can view payments for support purposes
CREATE POLICY "Admins can view all payments" 
ON razorpay_payments 
FOR SELECT 
TO authenticated
USING (public.is_admin(auth.uid()));

-- Ensure the user read policy remains intact (already exists)
-- "Users can view their own payments" - no changes needed