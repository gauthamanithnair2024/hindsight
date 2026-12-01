// Manual types for YouTube data until Supabase types are updated
export interface YouTubeAccountData {
  id: number;
  platform_user_id: string;
  username: string | null;
  full_name: string | null;
  biography: string | null;
  profile_picture_url: string | null;
  subscriber_count: number | null;
  total_views: number | null;
  total_comments: number | null;
  total_likes: number | null;
  total_posts: number | null;
  engagement_rate: number | null;
  avg_views: number | null;
  avg_comments: number | null;
  avg_likes: number | null;
  short_videos: number | null;
  long_videos: number | null;
  top_posts: any[] | null;
  best_posting_times: Record<string, any> | null;
  day_performance: Record<string, any> | null;
  hourly_performance: Record<string, any> | null;
  posts_by_month: Record<string, any> | null;
  audience_insights: Record<string, any> | null;
  growth_analysis: Record<string, any> | null;
  origin: string | null;
  created_at: string | null;
  updated_at: string | null;
}