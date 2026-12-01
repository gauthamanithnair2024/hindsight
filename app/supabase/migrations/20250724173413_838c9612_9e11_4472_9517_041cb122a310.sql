-- Enable RLS on youtube_account_data table
ALTER TABLE public.youtube_account_data ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for youtube_account_data table
CREATE POLICY "Service role can insert youtube data" 
ON public.youtube_account_data 
FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Service role can update youtube data" 
ON public.youtube_account_data 
FOR UPDATE 
USING (true);

CREATE POLICY "Users can view youtube data" 
ON public.youtube_account_data 
FOR SELECT 
USING (true);