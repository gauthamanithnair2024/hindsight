import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Heart, MessageCircle, Eye, TrendingUp } from 'lucide-react';
import { formatNumber } from '@/utils/accountUtils';
import { AccountData } from '@/types/accountTypes';
import { InstagramEmbed } from '@/components/ui/InstagramEmbed';
import { YouTubeEmbed } from '@/components/ui/YouTubeEmbed';
import { TikTokEmbed } from '@/components/ui/TikTokEmbed';

interface TopPost {
  day: number;
  url: string;
  code: string;
  hour: number;
  year: number;
  likes: number;
  month: number;
  views: number;
  weekday: string;
  comments: number;
  created_at: string;
  engagement: number;
  title?: string;
}

interface TopPostsSectionProps {
  topPosts: TopPost[];
  isYouTube: boolean;
  isTikTok: boolean;
  account: AccountData;
}

export const TopPostsSection = ({ topPosts, isYouTube, isTikTok, account }: TopPostsSectionProps) => {
  const [showAll, setShowAll] = useState(false);
  const visiblePosts = showAll ? topPosts.slice(0, 6) : topPosts.slice(0, 3);

  return (
    <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-6">
      <div className="flex items-center gap-2 mb-6">
        <TrendingUp className="w-6 h-6 text-yellow-600" />
        <h3 className="text-xl font-bold text-foreground">Top Performing Posts</h3>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
        {visiblePosts.map((post, index) => (
          <div key={post.code || index} className="bg-muted border-2 border-foreground overflow-hidden">
            <div className="p-4 border-b-2 border-foreground">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 bg-foreground text-background flex items-center justify-center">
                    <span className="font-bold text-xs">#{index + 1}</span>
                  </div>
                  <span className="text-muted-foreground font-medium text-sm">Top Post</span>
                </div>
                <div className="bg-yellow-100 text-yellow-800 border border-yellow-600 px-2 py-1 text-xs font-bold">
                  {post.engagement ? post.engagement.toFixed(1) : '0.0'}% ER
                </div>
              </div>
              
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-1">
                    <Heart className="w-3 h-3 text-red-500" />
                    <span>{formatNumber(post.likes)}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <MessageCircle className="w-3 h-3 text-blue-500" />
                    <span>{formatNumber(post.comments)}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Eye className="w-3 h-3 text-green-600" />
                    <span>{formatNumber(post.views)}</span>
                  </div>
                </div>
                <div className="text-muted-foreground">
                  {new Date(post.created_at).toLocaleDateString()}
                </div>
              </div>
            </div>

            <div className="h-96">
              {isYouTube ? (
                <YouTubeEmbed url={post.url} className="w-full h-full" />
              ) : isTikTok ? (
                <TikTokEmbed url={post.url} className="w-full h-full" />
              ) : (
                <InstagramEmbed url={post.url} className="w-full h-full" />
              )}
            </div>

            <div className="p-4 border-t-2 border-foreground">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{post.weekday}</span>
                <span>{String(post.hour).padStart(2, '0')}:00</span>
              </div>
            </div>
          </div>
        ))}
      </div>
      {topPosts.length > 3 && !showAll && (
        <button
          onClick={() => setShowAll(true)}
          className="mt-4 w-full border-2 border-foreground bg-muted hover:bg-muted/80 transition-colors p-3 text-sm font-bold text-foreground"
        >
          Show all {Math.min(topPosts.length, 6)} posts
        </button>
      )}
    </Card>
  );
};
