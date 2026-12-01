-- Create account processing queue table
CREATE TABLE public.account_processing_queue (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  account_id UUID NOT NULL REFERENCES public.social_accounts(id) ON DELETE CASCADE,
  username TEXT NOT NULL,
  platform TEXT NOT NULL,
  user_id UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  retry_count INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.account_processing_queue ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Admins can view all queue items" 
ON public.account_processing_queue 
FOR SELECT 
USING (is_admin(auth.uid()));

CREATE POLICY "Service role can manage queue items" 
ON public.account_processing_queue 
FOR ALL 
USING (is_service_role())
WITH CHECK (is_service_role());

-- Create index for efficient queue processing
CREATE INDEX idx_account_processing_queue_status_created 
ON public.account_processing_queue (status, created_at) 
WHERE status IN ('pending', 'failed');

-- Create trigger for updating updated_at
CREATE TRIGGER update_account_processing_queue_updated_at
BEFORE UPDATE ON public.account_processing_queue
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Enable pg_cron extension if not already enabled
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Enable pg_net extension for HTTP calls if not already enabled
CREATE EXTENSION IF NOT EXISTS pg_net;