-- Create account_history table to track all add/delete actions
CREATE TABLE public.account_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  account_username TEXT NOT NULL,
  platform TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('add', 'delete')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  ip_address INET,
  user_agent TEXT
);

-- Create index for efficient querying of recent actions
CREATE INDEX idx_account_history_user_date ON public.account_history (user_id, created_at DESC);

-- Enable RLS
ALTER TABLE public.account_history ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view their own account history" 
ON public.account_history 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Service can insert account history" 
ON public.account_history 
FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Admins can view all account history" 
ON public.account_history 
FOR ALL 
USING (is_admin(auth.uid()));

-- Create function to detect abuse patterns
CREATE OR REPLACE FUNCTION public.detect_account_abuse(check_user_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE SECURITY DEFINER
AS $$
  SELECT COUNT(*) > 10
  FROM public.account_history
  WHERE user_id = check_user_id
    AND created_at > NOW() - INTERVAL '24 hours';
$$;

-- Add abuse_flagged column to profiles table
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS abuse_flagged BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS abuse_flagged_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS abuse_reason TEXT;