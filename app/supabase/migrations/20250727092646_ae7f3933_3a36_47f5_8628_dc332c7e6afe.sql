-- Create the update_updated_at_column function if it doesn't exist
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create TikTok account data table with TikTok-specific metrics
CREATE TABLE public.tiktok_account_data (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  platform_user_id TEXT UNIQUE NOT NULL,
  username TEXT,
  nickname TEXT,
  sec_uid TEXT, -- TikTok-specific secure user ID
  signature TEXT, -- TikTok bio
  profile_picture_url TEXT,
  avatar_larger TEXT, -- TikTok provides multiple avatar sizes
  avatar_medium TEXT,
  avatar_thumb TEXT,
  verified BOOLEAN DEFAULT false,
  is_private BOOLEAN DEFAULT false,
  is_business_account BOOLEAN DEFAULT false,
  
  -- Follower metrics
  follower_count INTEGER,
  following_count INTEGER,
  
  -- Content metrics
  total_posts INTEGER,
  total_likes BIGINT,
  total_comments BIGINT,
  total_shares BIGINT, -- TikTok-specific
  total_views BIGINT,
  total_downloads BIGINT DEFAULT 0, -- TikTok-specific
  total_bookmarks BIGINT DEFAULT 0, -- TikTok-specific
  
  -- Averages
  avg_likes DOUBLE PRECISION,
  avg_comments DOUBLE PRECISION,
  avg_shares DOUBLE PRECISION, -- TikTok-specific
  avg_views DOUBLE PRECISION,
  avg_downloads DOUBLE PRECISION DEFAULT 0, -- TikTok-specific
  avg_bookmarks DOUBLE PRECISION DEFAULT 0, -- TikTok-specific
  
  -- Engagement
  engagement_rate DOUBLE PRECISION,
  
  -- TikTok-specific content types
  short_videos INTEGER DEFAULT 0,
  medium_videos INTEGER DEFAULT 0,
  long_videos INTEGER DEFAULT 0,
  
  -- Analysis data (JSONB for flexibility)
  best_posting_times JSONB,
  day_performance JSONB,
  hourly_performance JSONB,
  posts_by_month JSONB,
  top_posts JSONB,
  growth_analysis JSONB,
  audience_insights JSONB,
  
  -- TikTok-specific analysis
  music_analysis JSONB, -- Popular music tracks used
  hashtag_analysis JSONB, -- Popular hashtags used
  video_duration_analysis JSONB, -- Duration preferences
  download_patterns JSONB, -- Download behavior analysis
  bookmark_patterns JSONB, -- Bookmark behavior analysis
  
  -- Raw data storage
  raw_posts_json JSONB,
  
  -- Metadata
  region TEXT,
  language TEXT,
  business_category TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  -- Scraping metadata
  last_scraped_at TIMESTAMP WITH TIME ZONE,
  scraping_status TEXT DEFAULT 'pending',
  total_pages_scraped INTEGER DEFAULT 0,
  scraping_completion_rate DOUBLE PRECISION DEFAULT 0
);

-- Enable Row Level Security
ALTER TABLE public.tiktok_account_data ENABLE ROW LEVEL SECURITY;

-- Create policies for TikTok data access
CREATE POLICY "Service role can insert tiktok data" 
ON public.tiktok_account_data 
FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Service role can update tiktok data" 
ON public.tiktok_account_data 
FOR UPDATE 
USING (true);

CREATE POLICY "Users can view tiktok data" 
ON public.tiktok_account_data 
FOR SELECT 
USING (true);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_tiktok_account_data_updated_at
BEFORE UPDATE ON public.tiktok_account_data
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create indexes for better performance
CREATE INDEX idx_tiktok_account_data_platform_user_id ON public.tiktok_account_data(platform_user_id);
CREATE INDEX idx_tiktok_account_data_username ON public.tiktok_account_data(username);
CREATE INDEX idx_tiktok_account_data_updated_at ON public.tiktok_account_data(updated_at DESC);