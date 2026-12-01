
export interface BestPostingTimes {
  best_days?: Array<{
    weekday: string;
    posts_count: number;
    avg_engagement: number;
  }>;
  best_hours?: Array<{
    hour: number;
    posts_count: number;
    avg_engagement: number;
  }>;
}

export interface DayPerformance {
  [day: string]: {
    count: number;
    avg_engagement: number;
    total_engagement: number;
  };
}

export interface HourlyPerformance {
  [hour: string]: {
    count: number;
    avg_engagement: number;
    total_engagement: number;
  };
}

export interface InstagramData {
  profile_picture_url?: string;
  is_verified?: boolean;
  full_name?: string;
  biography?: string;
  link_in_bio?: string;
  external_urls?: string[];
  followers_count?: number;
  total_views?: number;
  total_posts?: number;
  avg_views?: number;
  avg_likes?: number;
  avg_comments?: number;
  total_likes?: number;
  total_comments?: number;
  image_posts?: number;
  video_posts?: number;
  engagement_rate?: number;
  best_posting_times?: any;
  day_performance?: any;
  hourly_performance?: any;
  top_posts?: any;
  posts_by_month?: any;
  growth_analysis?: any;
  audience_insights?: any;
  ai_summary?: {
    account_overview?: {
      summary?: string;
      content_type?: string;
      audience_engagement?: string;
    };
    content_strategy?: {
      optimal_posting?: string;
      audience_insights?: string;
      content_recommendations?: string;
    };
    performance_metrics?: {
      engagement_trends?: string;
      growth_indicators?: string;
      best_performing_content?: string;
    };
    action_items?: string[];
  };
}

export interface YouTubeData {
  profile_picture_url?: string;
  full_name?: string;
  biography?: string;
  subscriber_count?: number;
  total_views?: number;
  total_posts?: number;
  avg_views?: number;
  avg_likes?: number;
  avg_comments?: number;
  total_likes?: number;
  total_comments?: number;
  short_videos?: number;
  long_videos?: number;
  engagement_rate?: number;
  best_posting_times?: any;
  day_performance?: any;
  hourly_performance?: any;
  top_posts?: any;
  posts_by_month?: any;
  growth_analysis?: any;
  audience_insights?: any;
}

export interface TikTokData {
  profile_picture_url?: string;
  is_verified?: boolean;
  full_name?: string;
  biography?: string;
  follower_count?: number;  // Changed from followers_count to match database
  total_views?: number;
  total_posts?: number;
  avg_views?: number;
  avg_likes?: number;
  avg_comments?: number;
  total_likes?: number;
  total_comments?: number;
  engagement_rate?: number;
  best_posting_times?: any;
  day_performance?: any;
  hourly_performance?: any;
  top_posts?: any;
  posts_by_month?: any;
  growth_analysis?: any;
  audience_insights?: any;
}

export interface AccountData {
  id: string;
  username: string;
  platform?: string;
  instagramData?: InstagramData;
  youtubeData?: YouTubeData;
  tiktokData?: TikTokData;
  platform_user_id?: string;
}
