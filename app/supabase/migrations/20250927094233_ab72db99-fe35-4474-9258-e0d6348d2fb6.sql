-- Create table for YouTube discovery runs
CREATE TABLE public.youtube_discovery_runs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  niche TEXT NOT NULL,
  search_filters JSONB NOT NULL DEFAULT '{}',
  results_count INTEGER NOT NULL DEFAULT 0,
  channels_data JSONB NOT NULL DEFAULT '[]',
  api_usage JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.youtube_discovery_runs ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Users can view their own discovery runs" 
ON public.youtube_discovery_runs 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own discovery runs" 
ON public.youtube_discovery_runs 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own discovery runs" 
ON public.youtube_discovery_runs 
FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own discovery runs" 
ON public.youtube_discovery_runs 
FOR DELETE 
USING (auth.uid() = user_id);

-- Add trigger for automatic timestamp updates
CREATE TRIGGER update_youtube_discovery_runs_updated_at
BEFORE UPDATE ON public.youtube_discovery_runs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create index for better performance
CREATE INDEX idx_youtube_discovery_runs_user_id ON public.youtube_discovery_runs(user_id);
CREATE INDEX idx_youtube_discovery_runs_created_at ON public.youtube_discovery_runs(created_at DESC);