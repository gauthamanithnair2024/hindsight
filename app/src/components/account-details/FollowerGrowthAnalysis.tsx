import { Card } from '@/components/ui/card';
import { TrendingUp, Users, Calendar, BarChart3 } from 'lucide-react';
import { formatNumber } from '@/utils/accountUtils';
import { AccountData } from '@/types/accountTypes';

interface HistoricalDataPoint {
  followers_count?: number;
  total_posts?: number;
  posts_count?: number;
  total_views?: number;
  total_comments?: number;
  total_likes?: number;
  created_at: string;
  updated_at: string;
}

interface FollowerGrowthAnalysisProps {
  account: AccountData;
  historicalData: HistoricalDataPoint[];
  filteredPosts?: any[];
}

interface PostImpactData {
  postDate: string;
  postCount: number;
  followerGrowthWindow: number;
  baselineGrowth: number;
  postAttributedFollowers: number;
  confidence: 'high' | 'medium' | 'low';
  posts: any[];
  windowDays: number;
}

export const FollowerGrowthAnalysis = ({ account, historicalData, filteredPosts = [] }: FollowerGrowthAnalysisProps) => {
  // Parse posts from filteredPosts prop (from posts tables)
  const parsePostsData = () => {
    if (!Array.isArray(filteredPosts) || filteredPosts.length === 0) return [];

    return filteredPosts.map((post: any) => {
      const createdAt = post.created_time || post.created_at || post.published_at;
      if (!createdAt) return null;
      const dateObj = new Date(createdAt);
      if (isNaN(dateObj.getTime())) return null;

      return {
        ...post,
        created_at: dateObj.toISOString(),
        date: dateObj.toISOString().split('T')[0],
        likes: parseInt(post.likes || 0),
        comments: parseInt(post.comments || 0),
        views: parseInt(post.views || 0)
      };
    }).filter(Boolean);
  };

  // Get follower count for a specific date (or closest available)
  const getFollowerCountForDate = (targetDate: string): number | null => {
    if (!Array.isArray(historicalData)) return null;
    
    const targetTime = new Date(targetDate).getTime();
    
    // Find exact match first
    const exactMatch = historicalData.find(data => {
      const dataDate = new Date(data.created_at).toISOString().split('T')[0];
      return dataDate === targetDate;
    });
    
    if (exactMatch) return exactMatch.followers_count || null;
    
    // Find closest date within 1 day
    const closestData = historicalData
      .map(data => {
        const dataTime = new Date(data.created_at).getTime();
        return {
          ...data,
          timeDiff: Math.abs(dataTime - targetTime)
        };
      })
      .filter(data => data.timeDiff <= 24 * 60 * 60 * 1000) // Within 1 day
      .sort((a, b) => a.timeDiff - b.timeDiff)[0];
    
    return closestData?.followers_count || null;
  };

  // Calculate baseline daily growth from non-posting days
  const calculateBaselineGrowth = (postDates: string[]): number => {
    if (!Array.isArray(historicalData) || historicalData.length < 2) return 0;
    
    const sortedData = [...historicalData].sort((a, b) => 
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
    
    const nonPostingGrowthRates: number[] = [];
    
    // Calculate daily growth rates for consecutive days without posts
    for (let i = 1; i < sortedData.length; i++) {
      const currentData = sortedData[i];
      const prevData = sortedData[i - 1];
      
      const currentDate = new Date(currentData.created_at).toISOString().split('T')[0];
      const prevDate = new Date(prevData.created_at).toISOString().split('T')[0];
      
      // Check if neither date had posts (allowing for some buffer)
      const hasPostsAroundCurrent = postDates.some(postDate => {
        const postTime = new Date(postDate).getTime();
        const currentTime = new Date(currentDate).getTime();
        const daysDiff = Math.abs(currentTime - postTime) / (24 * 60 * 60 * 1000);
        return daysDiff <= 2; // Within 2 days of a post
      });
      
      const hasPostsAroundPrev = postDates.some(postDate => {
        const postTime = new Date(postDate).getTime();
        const prevTime = new Date(prevDate).getTime();
        const daysDiff = Math.abs(prevTime - postTime) / (24 * 60 * 60 * 1000);
        return daysDiff <= 2; // Within 2 days of a post
      });
      
      if (!hasPostsAroundCurrent && !hasPostsAroundPrev) {
        const currentFollowers = currentData.followers_count || 0;
        const prevFollowers = prevData.followers_count || 0;
        const daysDiff = Math.max(1, (new Date(currentDate).getTime() - new Date(prevDate).getTime()) / (24 * 60 * 60 * 1000));
        const dailyGrowth = (currentFollowers - prevFollowers) / daysDiff;
        
        nonPostingGrowthRates.push(dailyGrowth);
      }
    }
    
    if (nonPostingGrowthRates.length === 0) return 0;
    
    // Return median to avoid outliers affecting the baseline
    const sorted = nonPostingGrowthRates.sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  };

  // Analyze follower growth correlation with posts
  const analyzeFollowerGrowth = (): PostImpactData[] => {
    if (!Array.isArray(historicalData) || historicalData.length < 2) return [];
    
    const posts = parsePostsData();
    if (!Array.isArray(posts) || posts.length === 0) return [];

    // Group posts by date
    const postsByDate = posts.reduce((acc, post) => {
      const date = post.date;
      if (!acc[date]) acc[date] = [];
      acc[date].push(post);
      return acc;
    }, {} as Record<string, any[]>);

    const postDates = Object.keys(postsByDate);
    const baselineGrowth = calculateBaselineGrowth(postDates);
    
    console.log(`Calculated baseline growth: ${baselineGrowth} followers/day`);

    const results: PostImpactData[] = [];

    // Analyze each posting date
    Object.entries(postsByDate).forEach(([postDate, dayPosts]) => {
      const prePostFollowers = getFollowerCountForDate(postDate);
      
      if (prePostFollowers === null) {
        console.log(`No follower data available for post date: ${postDate}`);
        return;
      }

      // Look for follower data 3-4 days after the post
      let bestWindowData = null;
      let bestWindowDays = 0;
      
      for (let days = 3; days <= 4; days++) {
        const windowDate = new Date(postDate);
        windowDate.setDate(windowDate.getDate() + days);
        const windowDateStr = windowDate.toISOString().split('T')[0];
        
        const windowFollowers = getFollowerCountForDate(windowDateStr);
        if (windowFollowers !== null) {
          bestWindowData = windowFollowers;
          bestWindowDays = days;
          break;
        }
      }
      
      if (bestWindowData === null) {
        console.log(`No follower data available for 3-4 day window after: ${postDate}`);
        return;
      }

      const followerGrowthWindow = bestWindowData - prePostFollowers;
      const expectedBaselineGrowth = baselineGrowth * bestWindowDays;
      const postAttributedFollowers = Math.max(0, followerGrowthWindow - expectedBaselineGrowth);
      
      // Calculate confidence based on various factors
      let confidence: 'high' | 'medium' | 'low' = 'low';
      const totalEngagement = Array.isArray(dayPosts) ? dayPosts.reduce((sum, post) => sum + post.likes + post.comments, 0) : 0;
      const avgViews = Array.isArray(dayPosts) && dayPosts.length > 0 ? dayPosts.reduce((sum, post) => sum + post.views, 0) / dayPosts.length : 0;
      
      if (postAttributedFollowers > Math.abs(baselineGrowth) * 2 && totalEngagement > 100) {
        confidence = 'high';
      } else if (postAttributedFollowers > Math.abs(baselineGrowth) && totalEngagement > 50) {
        confidence = 'medium';
      }

      console.log(`Post on ${postDate}: ${followerGrowthWindow} total growth, ${expectedBaselineGrowth.toFixed(1)} baseline, ${postAttributedFollowers.toFixed(0)} attributed to posts`);

      results.push({
        postDate,
        postCount: Array.isArray(dayPosts) ? dayPosts.length : 0,
        followerGrowthWindow: Math.round(followerGrowthWindow),
        baselineGrowth: Math.round(expectedBaselineGrowth),
        postAttributedFollowers: Math.round(postAttributedFollowers),
        confidence,
        posts: Array.isArray(dayPosts) ? dayPosts.sort((a, b) => (b.likes + b.comments) - (a.likes + a.comments)).slice(0, 3) : [],
        windowDays: bestWindowDays
      });
    });

    return results
      .filter(result => result.postAttributedFollowers > 0)
      .sort((a, b) => b.postAttributedFollowers - a.postAttributedFollowers)
      .slice(0, 10);
  };

  const growthAnalysis = analyzeFollowerGrowth();

  if (!Array.isArray(growthAnalysis) || growthAnalysis.length === 0) {
    return (
      <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-6">
        <div className="text-center py-8">
          <TrendingUp className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-bold text-foreground mb-2">No Growth Data Available</h3>
          <p className="text-muted-foreground text-sm">
            Not enough historical data to analyze follower growth correlation with posts.
          </p>
        </div>
      </Card>
    );
  }

  const getConfidenceColor = (confidence: string) => {
    switch (confidence) {
      case 'high': return 'text-green-700 bg-green-100 border-green-600';
      case 'medium': return 'text-yellow-700 bg-yellow-100 border-yellow-600';
      case 'low': return 'text-muted-foreground bg-muted border-foreground';
      default: return 'text-muted-foreground bg-muted border-foreground';
    }
  };

  const totalEstimatedFollowers = growthAnalysis.reduce((sum, item) => sum + item.postAttributedFollowers, 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-12 h-12 border-2 border-foreground bg-primary flex items-center justify-center">
          <TrendingUp className="w-6 h-6 text-primary-foreground" />
        </div>
        <div>
          <h3 className="text-xl font-bold text-foreground">Post Impact Analysis</h3>
          <p className="text-muted-foreground text-sm">
            Follower growth attributed to posts (3-4 day window analysis)
          </p>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-4">
          <div className="flex items-center gap-3">
            <Users className="w-5 h-5 text-foreground" />
            <div>
              <div className="text-2xl font-bold text-foreground">{formatNumber(totalEstimatedFollowers)}</div>
              <div className="text-xs text-muted-foreground">Total from Posts</div>
            </div>
          </div>
        </Card>
        
        <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-4">
          <div className="flex items-center gap-3">
            <Calendar className="w-5 h-5 text-foreground" />
            <div>
              <div className="text-2xl font-bold text-foreground">{growthAnalysis.length}</div>
              <div className="text-xs text-muted-foreground">Analyzed Posts</div>
            </div>
          </div>
        </Card>
        
        <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-4">
          <div className="flex items-center gap-3">
            <BarChart3 className="w-5 h-5 text-foreground" />
            <div>
              <div className="text-2xl font-bold text-foreground">
                {Math.round(totalEstimatedFollowers / Math.max(growthAnalysis.length, 1))}
              </div>
              <div className="text-xs text-muted-foreground">Avg. per Post</div>
            </div>
          </div>
        </Card>
      </div>

      {/* Analysis Results */}
      <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-6">
        <h4 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2">
          <TrendingUp className="w-5 h-5" />
          Top Performing Posts
        </h4>
        
        <div className="space-y-4">
          {growthAnalysis.map((item, index) => (
            <div key={`${item.postDate}-${index}`} className="border-2 border-foreground bg-muted p-4">
              <div className="flex justify-between items-start mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-foreground text-background flex items-center justify-center">
                    <span className="font-bold text-sm">#{index + 1}</span>
                  </div>
                  <div>
                    <div className="text-foreground font-bold">
                      {new Date(item.postDate).toLocaleDateString('en-US', { 
                        month: 'short', 
                        day: 'numeric', 
                        year: 'numeric' 
                      })}
                    </div>
                    <div className="text-muted-foreground text-sm">
                      {item.postCount} post{item.postCount > 1 ? 's' : ''} • {item.windowDays} day window
                    </div>
                  </div>
                </div>
                
                <div className={`px-2 py-1 text-xs font-bold border-2 ${getConfidenceColor(item.confidence)}`}>
                  {item.confidence} confidence
                </div>
              </div>
              
              <div className="grid grid-cols-3 gap-4 mb-3">
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-700">
                    +{formatNumber(item.postAttributedFollowers)}
                  </div>
                  <div className="text-xs text-muted-foreground">From Posts</div>
                </div>
                <div className="text-center">
                  <div className="text-xl font-bold text-foreground">
                    +{formatNumber(item.followerGrowthWindow)}
                  </div>
                  <div className="text-xs text-muted-foreground">Total Growth</div>
                </div>
                <div className="text-center">
                  <div className="text-lg font-bold text-muted-foreground">
                    +{formatNumber(item.baselineGrowth)}
                  </div>
                  <div className="text-xs text-muted-foreground">Baseline</div>
                </div>
              </div>
              
              {Array.isArray(item.posts) && item.posts.length > 0 && (
                <div className="border-t-2 border-foreground pt-3">
                  <div className="text-sm text-muted-foreground mb-2">Top performing posts:</div>
                  <div className="space-y-2">
                    {item.posts.slice(0, 2).map((post, postIndex) => (
                      <div key={postIndex} className="flex items-center justify-between text-xs">
                        <div className="text-foreground truncate flex-1 mr-2">
                          Post {postIndex + 1} • {formatNumber(post.likes)} likes • {formatNumber(post.comments)} comments
                        </div>
                        <div className="text-primary font-bold">
                          {formatNumber(post.views)} views
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* Methodology Note */}
      <Card className="border-2 border-foreground bg-muted p-4">
        <div className="flex items-start gap-3">
          <div className="w-5 h-5 border-2 border-foreground bg-background flex items-center justify-center mt-0.5">
            <span className="text-foreground text-xs font-bold">i</span>
          </div>
          <div>
            <h5 className="text-sm font-bold text-foreground mb-1">Improved Methodology</h5>
            <p className="text-xs text-muted-foreground leading-relaxed">
              We analyze follower growth in a 3-4 day window after each post. Baseline growth is calculated from non-posting periods. 
              Post-attributed followers = (actual growth in window - baseline growth). Only posts with available data are analyzed.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
};
