import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  Eye, 
  Heart, 
  MessageCircle, 
  TrendingUp, 
  BarChart3,
  PieChart,
  Users,
  Clock
} from 'lucide-react';
import { formatNumber } from '@/utils/accountUtils';

interface PlatformStats {
  count: number;
  views: number;
  engagement: number;
}

interface ContentTypeStats {
  count: number;
  avgViews: number;
  totalViews: number;
}

interface StatsVisualizationProps {
  stats: {
    totalViews: number;
    avgViews: number;
    avgLikes: number;
    avgComments: number;
  };
  posts: any[];
  timePeriod: string;
}

export const StatsVisualization: React.FC<StatsVisualizationProps> = ({ 
  stats, 
  posts, 
  timePeriod 
}) => {
  // Platform breakdown
  const platformStats: Record<string, PlatformStats> = posts.reduce((acc, post) => {
    if (!acc[post.platform]) {
      acc[post.platform] = { count: 0, views: 0, engagement: 0 };
    }
    acc[post.platform].count++;
    acc[post.platform].views += post.views || 0;
    acc[post.platform].engagement += post.engagement || 0;
    return acc;
  }, {} as Record<string, PlatformStats>);

  // Content type analysis
  const contentTypeStats: Record<string, ContentTypeStats> = posts.reduce((acc, post) => {
    const type = post.is_video_post || post.is_short || post.duration_seconds > 0 ? 'video' : 'image';
    if (!acc[type]) {
      acc[type] = { count: 0, avgViews: 0, totalViews: 0 };
    }
    acc[type].count++;
    acc[type].totalViews += post.views || 0;
    acc[type].avgViews = acc[type].totalViews / acc[type].count;
    return acc;
  }, {} as Record<string, ContentTypeStats>);

  // Performance distribution
  const performanceRanges = {
    high: posts.filter(p => (p.views || 0) > stats.avgViews * 2).length,
    medium: posts.filter(p => (p.views || 0) >= stats.avgViews && (p.views || 0) <= stats.avgViews * 2).length,
    low: posts.filter(p => (p.views || 0) < stats.avgViews).length
  };

  const getPlatformColor = (platform: string) => {
    switch (platform) {
      case 'instagram': return 'from-purple-500 to-pink-500';
      case 'youtube': return 'from-red-500 to-red-600';
      case 'tiktok': return 'from-black to-gray-800';
      default: return 'from-gray-500 to-gray-600';
    }
  };

  const getTimePeriodLabel = (period: string) => {
    switch (period) {
      case 'week': return 'Last Week';
      case 'month': return 'Last Month';
      case '3months': return 'Last 3 Months';
      case '6months': return 'Last 6 Months';
      case 'year': return 'Last Year';
      case 'all': return 'All Time';
      default: return 'Selected Period';
    }
  };

  return (
    <div className="space-y-6 mb-8">
      {/* Main Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="premium-card border-neon-blue/20 hover-scale transition-all duration-300 hover:border-neon-blue/40">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-neon-blue/10 border border-neon-blue/20">
                  <Eye className="w-5 h-5 text-neon-blue" />
                </div>
                <div>
                  <div className="text-2xl font-bold text-white font-space">
                    {formatNumber(stats.totalViews)}
                  </div>
                  <div className="text-sm text-gray-400 font-space">Total Views</div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="premium-card border-neon-blue/20 hover-scale transition-all duration-300 hover:border-electric-blue/40">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-electric-blue/10 border border-electric-blue/20">
                  <BarChart3 className="w-5 h-5 text-electric-blue" />
                </div>
                <div>
                  <div className="text-2xl font-bold text-white font-space">
                    {formatNumber(stats.avgViews)}
                  </div>
                  <div className="text-sm text-gray-400 font-space">Average Views</div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="premium-card border-neon-blue/20 hover-scale transition-all duration-300 hover:border-red-500/40">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-red-500/10 border border-red-500/20">
                  <Heart className="w-5 h-5 text-red-400" />
                </div>
                <div>
                  <div className="text-2xl font-bold text-white font-space">
                    {formatNumber(stats.avgLikes)}
                  </div>
                  <div className="text-sm text-gray-400 font-space">Average Likes</div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="premium-card border-neon-blue/20 hover-scale transition-all duration-300 hover:border-green-500/40">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-green-500/10 border border-green-500/20">
                  <MessageCircle className="w-5 h-5 text-green-400" />
                </div>
                <div>
                  <div className="text-2xl font-bold text-white font-space">
                    {formatNumber(stats.avgComments)}
                  </div>
                  <div className="text-sm text-gray-400 font-space">Average Comments</div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Platform & Performance Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Platform Breakdown */}
        <Card className="premium-card border-neon-blue/20">
          <CardContent className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <PieChart className="w-5 h-5 text-neon-blue" />
              <h3 className="text-white font-medium">Platform Performance</h3>
              <Badge variant="outline" className="text-xs">
                {getTimePeriodLabel(timePeriod)}
              </Badge>
            </div>

            <div className="space-y-4">
              {Object.entries(platformStats).map(([platform, data]) => {
                const percentage = ((data.count / posts.length) * 100).toFixed(1);
                const avgViews = Math.round(data.views / data.count);
                
                return (
                  <div key={platform} className="space-y-2">
                    <div className="flex justify-between items-center">
                      <div className="flex items-center gap-2">
                        <Badge className={`bg-gradient-to-r ${getPlatformColor(platform)} text-white`}>
                          {platform}
                        </Badge>
                        <span className="text-sm text-gray-400">
                          {data.count} posts ({percentage}%)
                        </span>
                      </div>
                      <span className="text-sm text-white font-medium">
                        {formatNumber(avgViews)} avg views
                      </span>
                    </div>
                    
                    <div className="w-full bg-gray-700 rounded-full h-2">
                      <div 
                        className={`h-2 rounded-full bg-gradient-to-r ${getPlatformColor(platform)}`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Performance Distribution */}
        <Card className="premium-card border-neon-blue/20">
          <CardContent className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <TrendingUp className="w-5 h-5 text-neon-blue" />
              <h3 className="text-white font-medium">Performance Distribution</h3>
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded bg-green-500"></div>
                  <span className="text-sm text-gray-300">High Performers</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-white font-medium">{performanceRanges.high}</span>
                  <span className="text-xs text-gray-400">
                    ({((performanceRanges.high / posts.length) * 100).toFixed(1)}%)
                  </span>
                </div>
              </div>

              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded bg-yellow-500"></div>
                  <span className="text-sm text-gray-300">Average Performers</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-white font-medium">{performanceRanges.medium}</span>
                  <span className="text-xs text-gray-400">
                    ({((performanceRanges.medium / posts.length) * 100).toFixed(1)}%)
                  </span>
                </div>
              </div>

              <div className="flex justify-between items-center">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded bg-red-500"></div>
                  <span className="text-sm text-gray-300">Low Performers</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-white font-medium">{performanceRanges.low}</span>
                  <span className="text-xs text-gray-400">
                    ({((performanceRanges.low / posts.length) * 100).toFixed(1)}%)
                  </span>
                </div>
              </div>

              <div className="mt-4 p-3 bg-gray-800/50 rounded-lg">
                <div className="flex items-center gap-2 text-sm text-gray-400">
                  <Clock className="w-4 h-4" />
                  <span>Based on {posts.length} posts from {getTimePeriodLabel(timePeriod).toLowerCase()}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Content Type Analysis */}
      {Object.keys(contentTypeStats).length > 1 && (
        <Card className="premium-card border-neon-blue/20">
          <CardContent className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <BarChart3 className="w-5 h-5 text-neon-blue" />
              <h3 className="text-white font-medium">Content Type Performance</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Object.entries(contentTypeStats).map(([type, data]) => (
                <div key={type} className="p-4 bg-gray-800/30 rounded-lg border border-gray-700">
                  <div className="flex justify-between items-center mb-2">
                    <h4 className="text-white font-medium capitalize">{type}s</h4>
                    <Badge variant="outline" className="text-xs">
                      {data.count} posts
                    </Badge>
                  </div>
                  <div className="text-2xl font-bold text-neon-blue">
                    {formatNumber(data.avgViews)}
                  </div>
                  <div className="text-sm text-gray-400">Average views per post</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};