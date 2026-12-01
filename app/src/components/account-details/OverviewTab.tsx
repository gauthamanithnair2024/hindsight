
import { Card } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Users, Eye, Image, MessageCircle, TrendingUp, Heart } from 'lucide-react';
import { getMetricLabel, formatNumber } from '@/utils/accountUtils';
import { AccountData } from '@/types/accountTypes';
import { MetricChart } from './MetricChart';
import { PostsUnavailableWarning } from './PostsUnavailableWarning';

interface OverviewTabProps {
  account: AccountData;
  selectedMetric: string;
  onMetricChange: (metric: string) => void;
  chartData: any[];
}

export const OverviewTab = ({ account, selectedMetric, onMetricChange, chartData }: OverviewTabProps) => {
  const isYouTube = account.platform === 'youtube';
  const isTikTok = account.platform === 'tiktok';
  const data = isYouTube ? account.youtubeData : isTikTok ? account.tiktokData : account.instagramData;

  // Use summary stats (web_info from backend), not indexed count from posts table
  const followers = isYouTube ? account.youtubeData?.subscriber_count : isTikTok ? account.tiktokData?.follower_count : account.instagramData?.followers_count;
  const posts = data?.total_posts ?? (data as { posts_count?: number })?.posts_count;
  const views = data?.total_views;
  const likes = data?.total_likes ?? (data?.avg_likes && data?.total_posts ? Math.round(data.avg_likes * data.total_posts) : null);
  const comments = data?.total_comments ?? (data?.avg_comments && data?.total_posts ? Math.round(data.avg_comments * data.total_posts) : null);

  const statsItems = [
    { label: isYouTube ? 'Subscribers' : 'Followers', value: followers, icon: Users },
    { label: isYouTube ? 'Videos' : 'Posts', value: posts, icon: Image },
    { label: 'Views', value: views, icon: Eye },
    { label: 'Likes', value: likes, icon: Heart },
    { label: 'Comments', value: comments, icon: MessageCircle },
  ];

  return (
    <div className="space-y-6">
      <PostsUnavailableWarning account={account} />

      {/* Key Metrics Table */}
      <div className="border-2 border-foreground bg-card shadow-brutal-sm">
        <div className="grid grid-cols-5 divide-x-2 divide-foreground">
          {statsItems.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="p-4 text-center">
                <div className="flex items-center justify-center gap-1.5 mb-1">
                  <Icon className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wide">{item.label}</span>
                </div>
                <span className="text-lg font-bold text-foreground">{formatNumber(item.value ?? 0)}</span>
              </div>
            );
          })}
        </div>
      </div>
      <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-6">
        <div className="flex items-center justify-between mb-4">
          <h4 className="text-lg font-bold text-foreground">{getMetricLabel(selectedMetric, account.platform || 'instagram')} Over Time</h4>
          <Select value={selectedMetric} onValueChange={onMetricChange}>
            <SelectTrigger className="w-48 border-2 border-foreground bg-background text-foreground">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="border-2 border-foreground bg-background">
              <SelectItem value="followers">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  {isYouTube ? 'Subscribers' : 'Followers'}
                </div>
              </SelectItem>
              <SelectItem value="views">
                <div className="flex items-center gap-2">
                  <Eye className="w-4 h-4" />
                  Views
                </div>
              </SelectItem>
              <SelectItem value="posts">
                <div className="flex items-center gap-2">
                  <Image className="w-4 h-4" />
                  {isYouTube ? 'Videos' : 'Posts'}
                </div>
              </SelectItem>
              <SelectItem value="comments">
                <div className="flex items-center gap-2">
                  <MessageCircle className="w-4 h-4" />
                  Comments
                </div>
              </SelectItem>
              <SelectItem value="engagement">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4" />
                  Engagement Rate
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        <MetricChart chartData={chartData} selectedMetric={selectedMetric} platform={account.platform || 'instagram'} />
      </Card>
    </div>
  );
};
