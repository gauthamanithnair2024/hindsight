import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { 
  Eye, 
  Heart, 
  MessageCircle, 
  Share2, 
  ExternalLink, 
  Clock,
  Bookmark,
  BookmarkCheck,
  TrendingUp,
  Play
} from 'lucide-react';
import { InstagramEmbed } from '@/components/ui/InstagramEmbed';
import { YouTubeEmbed } from '@/components/ui/YouTubeEmbed';
import { TikTokEmbed } from '@/components/ui/TikTokEmbed';
import { formatNumber } from '@/utils/accountUtils';

interface PostCardProps {
  post: any;
  rank: number;
  onStar?: (postId: string) => void;
  isStarred?: boolean;
  showPreview?: boolean;
  followers?: number | null;
}

export const PostCard: React.FC<PostCardProps> = ({ 
  post, 
  rank, 
  onStar,
  isStarred = false,
  showPreview = false,
  followers = null
}) => {
  const [showFullPreview, setShowFullPreview] = useState(false);

  const getPlatformColor = (platform: string) => {
    switch (platform) {
      case 'instagram': return 'bg-gradient-to-r from-purple-500 to-pink-500';
      case 'youtube': return 'bg-red-600';
      case 'tiktok': return 'bg-black';
      default: return 'bg-gray-500';
    }
  };

  const formatDate = (dateString: string | Date) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined
    });
  };

  const getPostEngagementRate = () => {
    // Use database engagement_rate if available, otherwise compute with followers denominator
    if (post.engagement_rate != null) return Number(post.engagement_rate).toFixed(2);
    if (!followers || followers === 0) return '0.00';
    const totalEngagement = (post.likes || 0) + (post.comments || 0);
    return ((totalEngagement / followers) * 100).toFixed(2);
  };

  return (
    <Card className="premium-card border-neon-blue/20 hover:border-neon-blue/40 transition-all duration-300 group">
      <CardContent className="p-6">
        <div className="flex items-start gap-4">
          {/* Rank Badge */}
          <div className="flex-shrink-0">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-white ${
              rank <= 3 ? 'bg-gradient-to-r from-yellow-400 to-yellow-600' : 'bg-gray-600'
            }`}>
              {rank}
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            {/* Header */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Badge className={`${getPlatformColor(post.platform)} text-white font-medium`}>
                  {post.platform}
                </Badge>
                <span className="text-sm text-gray-400">@{post.account_username}</span>
                <Clock className="w-3 h-3 text-gray-500" />
                <span className="text-xs text-gray-500">{formatDate(post.created_at)}</span>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onStar?.(post.id)}
                  className="h-8 w-8 p-0"
                >
                  {isStarred ? 
                    <BookmarkCheck className="w-4 h-4 text-neon-blue" /> : 
                    <Bookmark className="w-4 h-4 text-gray-400 hover:text-neon-blue" />
                  }
                </Button>
                {post.url && (
                  <Button
                    variant="ghost"
                    size="sm"
                    asChild
                    className="h-8 w-8 p-0"
                  >
                    <a href={post.url} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="w-4 h-4 text-gray-400 hover:text-neon-blue" />
                    </a>
                  </Button>
                )}
              </div>
            </div>

            {/* Title/Caption Preview */}
            {(post.title || post.caption) && (
              <div className="mb-3">
                <p className="text-white text-sm line-clamp-2 leading-relaxed">
                  {post.title || post.caption}
                </p>
              </div>
            )}

            {/* Metrics */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-blue-500/10 border border-blue-500/20">
                  <Eye className="w-4 h-4 text-blue-400" />
                </div>
                <div>
                  <div className="text-sm font-medium text-white">{formatNumber(post.views)}</div>
                  <div className="text-xs text-gray-400">Views</div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-red-500/10 border border-red-500/20">
                  <Heart className="w-4 h-4 text-red-400" />
                </div>
                <div>
                  <div className="text-sm font-medium text-white">{formatNumber(post.likes)}</div>
                  <div className="text-xs text-gray-400">Likes</div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-green-500/10 border border-green-500/20">
                  <MessageCircle className="w-4 h-4 text-green-400" />
                </div>
                <div>
                  <div className="text-sm font-medium text-white">{formatNumber(post.comments)}</div>
                  <div className="text-xs text-gray-400">Comments</div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="p-2 rounded-lg bg-purple-500/10 border border-purple-500/20">
                  <TrendingUp className="w-4 h-4 text-purple-400" />
                </div>
                <div>
                  <div className="text-sm font-medium text-white">{getPostEngagementRate()}%</div>
                  <div className="text-xs text-gray-400">Engagement</div>
                </div>
              </div>
            </div>

            {/* Embed Preview */}
            {showPreview && (
              <div className="mt-4">
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => setShowFullPreview(!showFullPreview)}
                  className="mb-3 border-neon-blue/30 text-neon-blue hover:border-neon-blue/60"
                >
                  <Play className="w-4 h-4 mr-2" />
                  {showFullPreview ? 'Hide Preview' : 'Show Preview'}
                </Button>

                {showFullPreview && (
                  <div className="rounded-lg overflow-hidden border border-gray-700">
                    {post.platform === 'instagram' && post.url && (
                      <InstagramEmbed url={post.url} />
                    )}
                    {post.platform === 'youtube' && post.url && (
                      <YouTubeEmbed url={post.url} />
                    )}
                    {post.platform === 'tiktok' && post.url && (
                      <TikTokEmbed url={post.url} />
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};