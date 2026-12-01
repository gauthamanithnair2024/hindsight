-- Add RLS policy to allow users to view their own account processing queue items
CREATE POLICY "Users can view their own queue items" 
ON public.account_processing_queue 
FOR SELECT 
USING (auth.uid() = user_id);