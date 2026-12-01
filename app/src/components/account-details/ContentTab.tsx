import { Card } from '@/components/ui/card';
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart as RechartsBarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ScatterChart, Scatter } from 'recharts';
import { Camera, Video, BarChart, Heart, MessageCircle, Eye, TrendingUp, Calendar, Users, ThumbsUp, Info, Star, Trophy, AlertCircle } from 'lucide-react';
import { formatNumber } from '@/utils/accountUtils';
import { AccountData } from '@/types/accountTypes';
import { TopPostsSection } from '@/components/account-details/TopPostsSection';
import { useState } from 'react';

interface ContentTabProps {
  account: AccountData;
  historicalData?: any[];
  filteredPosts?: any[];
}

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

interface PostPlotData {
  date: string;
  timestamp: number;
  likes: number;
  comments: number;
  views: number;
  engagement: number;
  total_engagement: number;
  url?: string;
  code?: string;
  performance_level?: 'excellent' | 'good' | 'average' | 'below-average';
}

export const ContentTab = ({
  account,
  historicalData = [],
  filteredPosts
}: ContentTabProps) => {
  const igData = account.instagramData;
  const ytData = account.youtubeData;
  const ttData = account.tiktokData;
  const isYouTube = account.platform === 'youtube';
  const isTikTok = account.platform === 'tiktok';
  const [selectedPostData, setSelectedPostData] = useState<PostPlotData | null>(null);
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 });
  const [showInsights, setShowInsights] = useState(true);

  // Parse top_posts data based on platform
  const topPosts: TopPost[] = isYouTube 
    ? (Array.isArray(ytData?.top_posts) ? ytData.top_posts.map(post => ({
        ...post,
        url: post.url || `https://www.youtube.com/watch?v=${post.videoId || post.id || ''}`
      })) : [])
    : isTikTok
    ? (ttData?.top_posts?.top_by_views ? ttData.top_posts.top_by_views.slice(0, 10).map((post: any) => ({
        ...post,
        title: post.title || `TikTok Video ${post.id}`,
        likes: post.likes || 0,
        comments: post.comments || 0, 
        views: post.views || 0,
        engagement: post.engagement_rate || 0,
        url: `https://www.tiktok.com/@${account.username}/video/${post.id || ''}`,
        code: post.id || '',
        created_at: post.upload_date || new Date().toISOString(),
        day: new Date(post.upload_date || Date.now()).getDate(),
        month: new Date(post.upload_date || Date.now()).getMonth() + 1,
        year: new Date(post.upload_date || Date.now()).getFullYear(),
        hour: new Date(post.upload_date || Date.now()).getHours(),
        weekday: new Date(post.upload_date || Date.now()).toLocaleDateString('en-US', { weekday: 'long' })
      })) : [])
    : (Array.isArray(igData?.top_posts) ? igData.top_posts : []);

  // Calculate content type data based on platform
  const contentTypeData = isYouTube ? [
    { name: 'Short Videos', value: ytData?.short_videos || 0, color: '#8B5CF6' },
    { name: 'Long Videos', value: ytData?.long_videos || 0, color: '#10B981' }
  ] : isTikTok ? [
    { name: 'Videos', value: ttData?.total_posts || 0, color: '#8B5CF6' }
  ] : [
    { name: 'Images', value: igData?.image_posts || 0, color: '#8B5CF6' },
    { name: 'Videos', value: igData?.video_posts || 0, color: '#10B981' }
  ];


  // Improved parsing for growth analysis data
  const parseGrowthAnalysis = (growthData: any) => {
    if (!growthData || typeof growthData !== 'object') return null;
    const bestPerformingMonths = growthData.best_performing_months;
    let bestMonthsData = [];
    if (bestPerformingMonths && typeof bestPerformingMonths === 'string') {
      try {
        const parts = bestPerformingMonths.split(',');
        for (let i = 0; i < parts.length; i += 2) {
          if (parts[i] && parts[i + 1]) {
            const month = parts[i].trim();
            const performance = parseFloat(parts[i + 1].trim());
            if (!isNaN(performance)) bestMonthsData.push({ month, performance });
          }
        }
      } catch (error) { console.error('Error parsing best performing months:', error); }
    }
    return { bestMonthsData };
  };

  // Parse audience insights data
  const parseAudienceInsights = (audienceData: any) => {
    if (!audienceData || typeof audienceData !== 'object') return null;
    
    if (isYouTube) {
      const contentPreferences = audienceData.content_preferences;
      if (!contentPreferences) {
        const totalShorts = ytData?.short_videos || 0;
        const totalLongs = ytData?.long_videos || 0;
        const totalLikes = ytData?.total_likes || 0;
        const totalComments = ytData?.total_comments || 0;
        const totalViews = ytData?.total_views || 0;
        const shortsRatio = totalShorts / (totalShorts + totalLongs) || 0.5;
        const longsRatio = totalLongs / (totalShorts + totalLongs) || 0.5;
        const shortVideoEngagement = { likes: Math.round(totalLikes * shortsRatio), comments: Math.round(totalComments * shortsRatio), views: Math.round(totalViews * shortsRatio) };
        const longVideoEngagement = { likes: Math.round(totalLikes * longsRatio), comments: Math.round(totalComments * longsRatio), views: Math.round(totalViews * longsRatio) };
        return {
          engagementComparisonData: [
            { type: 'Short Videos', likes: shortVideoEngagement.likes, comments: shortVideoEngagement.comments, views: shortVideoEngagement.views },
            { type: 'Long Videos', likes: longVideoEngagement.likes, comments: longVideoEngagement.comments, views: longVideoEngagement.views }
          ],
          imageEngagement: shortVideoEngagement,
          videoEngagement: longVideoEngagement
        };
      }
      const shortVideoEngagement = contentPreferences.short_video_engagement || {};
      const longVideoEngagement = contentPreferences.long_video_engagement || {};
      return {
        engagementComparisonData: [
          { type: 'Short Videos', likes: shortVideoEngagement.likes || 0, comments: shortVideoEngagement.comments || 0, views: shortVideoEngagement.views || 0 },
          { type: 'Long Videos', likes: longVideoEngagement.likes || 0, comments: longVideoEngagement.comments || 0, views: longVideoEngagement.views || 0 }
        ],
        imageEngagement: shortVideoEngagement,
        videoEngagement: longVideoEngagement
      };
    } else {
      const contentPreferences = audienceData.content_preferences;
      if (!contentPreferences) return null;
      const imageEngagement = contentPreferences.image_engagement || {};
      const videoEngagement = contentPreferences.video_engagement || {};
      return {
        engagementComparisonData: [
          { type: 'Images', likes: imageEngagement.likes || 0, comments: imageEngagement.comments || 0, views: 0 },
          { type: 'Videos', likes: videoEngagement.likes || 0, comments: videoEngagement.comments || 0, views: videoEngagement.views || 0 }
        ],
        imageEngagement,
        videoEngagement
      };
    }
  };
  const currentData = isYouTube ? ytData : isTikTok ? ttData : igData;
  const growthAnalysisData = parseGrowthAnalysis(currentData?.growth_analysis);
  const audienceInsightsData = parseAudienceInsights(currentData?.audience_insights);
  // Use filteredPosts for scatter plot (from posts tables)
  const postsPlotData = (filteredPosts || []).map((post: any) => {
      const createdAt = post.created_time || post.published_at || post.created_at;
      if (!createdAt) return null;
      const dateObj = new Date(createdAt);
      if (isNaN(dateObj.getTime())) return null;
      const likes = post.likes || 0;
      const comments = post.comments || 0;
      const views = post.views || 0;
      const engagement = post.engagement || 0;
      const totalEngagement = likes + comments;
      const url = isYouTube 
        ? (post.url || `https://www.youtube.com/watch?v=${post.video_id || ''}`)
        : isTikTok
        ? (post.url || `https://www.tiktok.com/@${account.username}/video/${post.post_id || ''}`)
        : (post.url || `https://instagram.com/p/${post.shortcode || ''}`);
      return {
        date: dateObj.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }),
        timestamp: dateObj.getTime(), likes, comments, views, engagement, total_engagement: totalEngagement, url,
        code: post.shortcode || post.video_id || post.post_id || '',
      } as PostPlotData;
    }).filter(Boolean).sort((a: any, b: any) => a.timestamp - b.timestamp);

  // Assign performance levels to filtered posts if needed
  if (filteredPosts?.length && postsPlotData.length > 0) {
    const totalEngagements = postsPlotData.map((p: any) => p.total_engagement);
    const avgEngagement = totalEngagements.reduce((a: number, b: number) => a + b, 0) / totalEngagements.length;
    postsPlotData.forEach((post: any) => {
      if (post) {
        const ratio = post.total_engagement / avgEngagement;
        if (ratio >= 2.0) post.performance_level = 'excellent';
        else if (ratio >= 1.3) post.performance_level = 'good';
        else if (ratio >= 0.7) post.performance_level = 'average';
        else post.performance_level = 'below-average';
      }
    });
  }

  // Calculate insights for the posts
  const getPostInsights = () => {
    if (postsPlotData.length === 0) return null;
    const totalEngagements = postsPlotData.map(p => p.total_engagement);
    const avgEngagement = totalEngagements.reduce((a, b) => a + b, 0) / totalEngagements.length;
    const maxEngagement = Math.max(...totalEngagements);
    const minEngagement = Math.min(...totalEngagements);
    const excellentPosts = postsPlotData.filter(p => p.performance_level === 'excellent');
    const belowAveragePosts = postsPlotData.filter(p => p.performance_level === 'below-average');
    const bestPost = postsPlotData.find(p => p.total_engagement === maxEngagement);
    const worstPost = postsPlotData.find(p => p.total_engagement === minEngagement);
    return { avgEngagement: Math.round(avgEngagement), maxEngagement, minEngagement, excellentCount: excellentPosts.length, belowAverageCount: belowAveragePosts.length, bestPost, worstPost, totalPosts: postsPlotData.length };
  };
  const insights = getPostInsights();

  // Get color for performance level
  const getPerformanceColor = (level?: string) => {
    switch (level) {
      case 'excellent': return '#10B981';
      case 'good': return '#F59E0B';
      case 'average': return '#6B7280';
      case 'below-average': return '#EF4444';
      default: return '#6B7280';
    }
  };

  // Custom tooltip component with user-friendly language
  const UserFriendlyTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const performanceText = {
        'excellent': 'Amazing Performance! 🚀',
        'good': 'Great Performance! ⭐',
        'average': 'Normal Performance',
        'below-average': 'Needs Improvement'
      };
      return (
        <div className="border-2 border-foreground bg-card p-4 shadow-brutal-sm max-w-xs">
          <p className="text-foreground font-bold mb-2">{`Posted: ${data.date}`}</p>
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-3 h-3 border border-foreground" style={{ backgroundColor: getPerformanceColor(data.performance_level) }} />
              <span className="text-foreground font-medium">
                {performanceText[data.performance_level] || 'Performance Unknown'}
              </span>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Heart className="w-4 h-4 text-red-500" />
                <span className="text-muted-foreground">{formatNumber(data.likes)} people loved this</span>
              </div>
              <div className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-blue-500" />
                <span className="text-muted-foreground">{formatNumber(data.comments)} comments</span>
              </div>
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-green-600" />
                <span className="text-muted-foreground">{formatNumber(data.views)} views</span>
              </div>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" />
                <span className="text-muted-foreground">{formatNumber(data.total_engagement)} total interactions</span>
              </div>
            </div>
            <div className="text-xs text-muted-foreground mt-3 pt-2 border-t border-foreground">
              💡 Click to view the actual post
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  // Handle scatter plot dot click to navigate to post
  const handleDotClick = (data: any) => {
    if (data && data.url) { window.open(data.url, '_blank'); }
  };

  const tooltipStyle = {
    backgroundColor: 'hsl(var(--card))',
    border: '2px solid hsl(var(--foreground))',
    borderRadius: '0px'
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-foreground">How Your Content Performs</h2>
      
      {/* Content Performance Insights */}
      {postsPlotData.length > 0 && (
        <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-6">
          <div className="flex items-start justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 border-2 border-foreground bg-primary flex items-center justify-center">
                <Star className="w-6 h-6 text-primary-foreground" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-foreground">Content Performance Insights</h3>
                <p className="text-muted-foreground text-sm">
                  See how well your {postsPlotData.length} posts are performing and find your best content
                </p>
              </div>
            </div>
            <button onClick={() => setShowInsights(!showInsights)} className="border-2 border-foreground bg-background px-3 py-2 text-sm text-foreground hover:bg-muted transition-colors flex items-center gap-2">
              <Info className="w-4 h-4" />
              {showInsights ? 'Hide' : 'Show'} Tips
            </button>
          </div>

          {showInsights && insights && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="border-2 border-foreground bg-card p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Trophy className="w-5 h-5 text-green-600" />
                  <span className="text-foreground font-bold">Top Performers</span>
                </div>
                <p className="text-2xl font-bold text-foreground">{insights.excellentCount}</p>
                <p className="text-xs text-muted-foreground">posts got amazing engagement</p>
              </div>
              
              <div className="border-2 border-foreground bg-card p-4">
                <div className="flex items-center gap-2 mb-2">
                  <TrendingUp className="w-5 h-5 text-blue-500" />
                  <span className="text-foreground font-bold">Average Popularity</span>
                </div>
                <p className="text-2xl font-bold text-foreground">{formatNumber(insights.avgEngagement)}</p>
                <p className="text-xs text-muted-foreground">interactions per post</p>
              </div>
              
              <div className="border-2 border-foreground bg-card p-4">
                <div className="flex items-center gap-2 mb-2">
                  <AlertCircle className="w-5 h-5 text-yellow-600" />
                  <span className="text-foreground font-bold">Needs Attention</span>
                </div>
                <p className="text-2xl font-bold text-foreground">{insights.belowAverageCount}</p>
                <p className="text-xs text-muted-foreground">posts could use improvement</p>
              </div>
            </div>
          )}

          <div className="border-2 border-foreground bg-muted p-4 mb-6">
            <div className="flex items-start gap-3">
              <Info className="w-5 h-5 text-foreground mt-0.5 flex-shrink-0" />
              <div>
                <h4 className="text-foreground font-bold mb-1">What am I looking at?</h4>
                <p className="text-muted-foreground text-sm">
                  Each dot represents one of your posts. The higher up a dot is, the more popular that post was. 
                  <span className="text-green-600 font-medium"> Green dots</span> are your most successful posts, 
                  <span className="text-yellow-600 font-medium"> yellow dots</span> performed well, 
                  <span className="text-muted-foreground font-medium"> gray dots</span> were average, and 
                  <span className="text-red-500 font-medium"> red dots</span> need improvement.
                </p>
              </div>
            </div>
          </div>

          <div className="h-80 relative">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart data={postsPlotData} margin={{ top: 20, right: 30, bottom: 60, left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" tick={{ fontSize: 12 }} interval="preserveStartEnd" label={{
                  value: 'When You Posted', position: 'insideBottom', offset: -10,
                  style: { textAnchor: 'middle', fill: 'hsl(var(--muted-foreground))' }
                }} />
                <YAxis stroke="hsl(var(--muted-foreground))" tick={{ fontSize: 12 }} label={{
                  value: 'Post Popularity (Likes + Comments)', angle: -90, position: 'insideLeft',
                  style: { textAnchor: 'middle', fill: 'hsl(var(--muted-foreground))' }
                }} />
                <Tooltip content={<UserFriendlyTooltip />} />
                <Scatter dataKey="total_engagement" fill="#8884d8" name="Post Popularity" r={8} cursor="pointer" onClick={handleDotClick} shape={(props: any) => {
                  const { cx, cy, payload } = props;
                  return <circle cx={cx} cy={cy} r={8} fill={getPerformanceColor(payload.performance_level)} stroke="hsl(var(--foreground))" strokeWidth={2} className="hover:opacity-80 transition-all duration-200" />;
                }} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}
      
      <div className={`grid grid-cols-1 ${!isTikTok ? 'lg:grid-cols-2' : ''} gap-6`}>
        {!isTikTok && (
          <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-6">
            <h3 className="text-lg font-bold mb-4 text-foreground">What kind of posts you make</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={contentTypeData} cx="50%" cy="50%" labelLine={false} label={({ name, percent }) => `${name} ${percent ? (percent * 100).toFixed(0) : 0}%`} outerRadius={80} fill="#8884d8" dataKey="value">
                    {contentTypeData.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.color} />)}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>
        )}

        <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-6">
          <h3 className="text-lg font-bold mb-4 text-foreground">Content Statistics</h3>
          <div className="space-y-4">
            {isYouTube ? (
              <>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Video className="w-5 h-5 text-purple-500" />
                    <span className="text-muted-foreground">Short Videos</span>
                  </div>
                  <span className="font-bold text-foreground">{ytData?.short_videos || 0}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Video className="w-5 h-5 text-green-600" />
                    <span className="text-muted-foreground">Long Videos</span>
                  </div>
                  <span className="font-bold text-foreground">{ytData?.long_videos || 0}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BarChart className="w-5 h-5 text-blue-500" />
                    <span className="text-muted-foreground">Total Videos</span>
                  </div>
                  <span className="font-bold text-foreground">{(ytData?.short_videos || 0) + (ytData?.long_videos || 0)}</span>
                </div>
              </>
            ) : isTikTok ? (
              <>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Video className="w-5 h-5 text-purple-500" />
                    <span className="text-muted-foreground">Total Videos</span>
                  </div>
                  <span className="font-bold text-foreground">{ttData?.total_posts || 0}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Heart className="w-5 h-5 text-red-500" />
                    <span className="text-muted-foreground">Total Likes</span>
                  </div>
                  <span className="font-bold text-foreground">{formatNumber(ttData?.total_likes)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MessageCircle className="w-5 h-5 text-blue-500" />
                    <span className="text-muted-foreground">Total Comments</span>
                  </div>
                  <span className="font-bold text-foreground">{formatNumber(ttData?.total_comments)}</span>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Camera className="w-5 h-5 text-purple-500" />
                    <span className="text-muted-foreground">Image Posts</span>
                  </div>
                  <span className="font-bold text-foreground">{igData?.image_posts || 0}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Video className="w-5 h-5 text-green-600" />
                    <span className="text-muted-foreground">Video Posts</span>
                  </div>
                  <span className="font-bold text-foreground">{igData?.video_posts || 0}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BarChart className="w-5 h-5 text-blue-500" />
                    <span className="text-muted-foreground">Total Posts</span>
                  </div>
                  <span className="font-bold text-foreground">{igData?.total_posts || 0}</span>
                </div>
              </>
            )}
          </div>
        </Card>
      </div>

      {topPosts.length > 0 && (
        <TopPostsSection topPosts={topPosts} isYouTube={isYouTube} isTikTok={isTikTok} account={account} />
      )}

      {(igData?.posts_by_month || ttData?.posts_by_month) && (
        <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-6">
          <h3 className="text-lg font-bold mb-4 text-foreground">Posting Activity by Month</h3>
          {(() => {
            const postsData = isTikTok ? ttData?.posts_by_month?.posts_by_month : igData?.posts_by_month;
            return typeof postsData === 'object' && Object.keys(postsData).length > 0 ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <RechartsBarChart data={Object.entries(postsData).map(([month, count]) => ({ month, posts: count }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" />
                    <YAxis stroke="hsl(var(--muted-foreground))" />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="posts" fill="#F59E0B" stroke="hsl(var(--foreground))" strokeWidth={1} />
                  </RechartsBarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-muted-foreground">No monthly posts data available</p>
            );
          })()}
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {growthAnalysisData?.bestMonthsData.length > 0 && (
          <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-6">
            <div className="flex items-center gap-2 mb-4">
              <Calendar className="w-5 h-5 text-yellow-600" />
              <h3 className="text-lg font-bold text-foreground">Best Performing Months</h3>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <RechartsBarChart data={growthAnalysisData.bestMonthsData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="month" stroke="hsl(var(--muted-foreground))" />
                  <YAxis stroke="hsl(var(--muted-foreground))" />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="performance" fill="#F59E0B" stroke="hsl(var(--foreground))" strokeWidth={1} />
                </RechartsBarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        )}
      </div>

      {audienceInsightsData && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-6">
            <div className="flex items-center gap-2 mb-4">
              <ThumbsUp className="w-5 h-5 text-purple-500" />
              <h3 className="text-lg font-bold text-foreground">Content Engagement Comparison</h3>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <RechartsBarChart data={audienceInsightsData.engagementComparisonData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="type" stroke="hsl(var(--muted-foreground))" />
                  <YAxis stroke="hsl(var(--muted-foreground))" />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="likes" fill="#EF4444" name="Likes" stroke="hsl(var(--foreground))" strokeWidth={1} />
                  <Bar dataKey="comments" fill="#3B82F6" name="Comments" stroke="hsl(var(--foreground))" strokeWidth={1} />
                </RechartsBarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-6">
            <div className="flex items-center gap-2 mb-4">
              <Users className="w-5 h-5 text-blue-500" />
              <h3 className="text-lg font-bold text-foreground">Engagement Breakdown</h3>
            </div>
            <div className="space-y-4">
              <div className="bg-muted border-2 border-foreground p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Video className="w-4 h-4 text-purple-500" />
                  <h4 className="text-sm font-bold text-foreground">{isYouTube ? 'Short Videos' : isTikTok ? 'TikTok Videos' : 'Image Content'}</h4>
                </div>
                <div className={`grid ${isYouTube || isTikTok ? 'grid-cols-3' : 'grid-cols-2'} gap-4 text-sm`}>
                  <div>
                    <span className="text-muted-foreground">Likes:</span>
                    <p className="text-lg font-bold text-foreground">{formatNumber(audienceInsightsData.imageEngagement.likes || 0)}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Comments:</span>
                    <p className="text-lg font-bold text-foreground">{formatNumber(audienceInsightsData.imageEngagement.comments || 0)}</p>
                  </div>
                  {(isYouTube || isTikTok) && (
                    <div>
                      <span className="text-muted-foreground">Views:</span>
                      <p className="text-lg font-bold text-foreground">{formatNumber(audienceInsightsData.imageEngagement.views || 0)}</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-muted border-2 border-foreground p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Video className="w-4 h-4 text-green-600" />
                  <h4 className="text-sm font-bold text-foreground">{isYouTube ? 'Long Videos' : isTikTok ? 'All Videos' : 'Video Content'}</h4>
                </div>
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">Likes:</span>
                    <p className="text-lg font-bold text-foreground">{formatNumber(audienceInsightsData.videoEngagement.likes || 0)}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Comments:</span>
                    <p className="text-lg font-bold text-foreground">{formatNumber(audienceInsightsData.videoEngagement.comments || 0)}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Views:</span>
                    <p className="text-lg font-bold text-foreground">{formatNumber(audienceInsightsData.videoEngagement.views || 0)}</p>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
