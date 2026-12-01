import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import { BarChart as RechartsBarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, LineChart, Line } from 'recharts';
import { formatNumber, calculateEngagementRate } from '@/utils/accountUtils';
import { convertUTCHourToLocalHour, formatHourWithTimezone, getTimezoneAbbreviation } from '@/utils/timezoneUtils';
import { AccountData, BestPostingTimes, DayPerformance, HourlyPerformance } from '@/types/accountTypes';
import { TrendingUp, Heart, MessageCircle, Eye, BarChart3, Clock, ChevronDown } from 'lucide-react';
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible';

interface ComputedStats {
  avg_likes: number;
  avg_comments: number;
  avg_views: number;
  total_likes: number;
  total_comments: number;
  total_views: number;
  total_posts: number;
  dayPerformance: { day: string; count: number; avgEngagement: number; totalEngagement: number }[];
  hourlyPerformance: { hour: string; count: number; avgEngagement: number; totalEngagement: number }[];
  bestDays: { weekday: string; avg_engagement: number; posts_count: number }[];
  bestHours: { hour: number; avg_engagement: number; posts_count: number }[];
}

interface EngagementTabProps {
  account: AccountData;
  computedStats?: ComputedStats | null;
}

const chartConfig = {
  value: {
    label: "Value",
    color: "hsl(var(--chart-1))",
  },
  avgEngagement: {
    label: "Avg Engagement",
    color: "hsl(var(--chart-2))",
  },
}

export const EngagementTab = ({ account, computedStats }: EngagementTabProps) => {
  const igData = account.instagramData;
  const ytData = account.youtubeData;
  const ttData = account.tiktokData;
  const isYouTube = account.platform === 'youtube';
  const isTikTok = account.platform === 'tiktok';
  
  const currentData = isYouTube ? ytData : isTikTok ? ttData : igData;

  // Use computed stats when available, otherwise fall back to account data
  const effectiveAvgLikes = computedStats ? computedStats.avg_likes : (currentData?.avg_likes || 0);
  const effectiveAvgComments = computedStats ? computedStats.avg_comments : (currentData?.avg_comments || 0);
  const effectiveAvgViews = computedStats ? computedStats.avg_views : (currentData?.avg_views || 0);
  const effectiveTotalLikes = computedStats ? computedStats.total_likes : (currentData?.total_likes || 0);
  const effectiveTotalComments = computedStats ? computedStats.total_comments : (currentData?.total_comments || 0);
  const effectiveTotalViews = computedStats ? computedStats.total_views : (currentData?.total_views || 0);

  const getBestPostingTimesData = () => {
    if (!currentData?.best_posting_times) return { bestDays: [], bestHours: [] };
    
    let data;
    if (isTikTok) {
      const bestPostingTimes = currentData.best_posting_times as any;
      if (!bestPostingTimes) return { bestDays: [], bestHours: [] };
      
      const bestHours = [];
      if (bestPostingTimes.best_posting_hours && Array.isArray(bestPostingTimes.best_posting_hours)) {
        for (const hour of bestPostingTimes.best_posting_hours) {
          const avgEngagement = bestPostingTimes.avg_engagement_by_hour?.[hour] || 0;
          const postsCount = bestPostingTimes.hourly_distribution?.[hour] || 0;
          bestHours.push({
            hour: parseInt(hour),
            avg_engagement: avgEngagement,
            posts_count: postsCount
          });
        }
      }
      
      const bestDays = [];
      if (currentData.day_performance?.avg_engagement_by_day) {
        const dayEngagement = currentData.day_performance.avg_engagement_by_day;
        const postsPerDay = currentData.day_performance.posts_by_day || {};
        
        Object.entries(dayEngagement).forEach(([day, engagement]) => {
          bestDays.push({
            weekday: day,
            avg_engagement: engagement as number,
            posts_count: postsPerDay[day] || 0
          });
        });
        bestDays.sort((a, b) => b.avg_engagement - a.avg_engagement);
      }
      
      data = { best_days: bestDays, best_hours: bestHours };
    } else {
      data = currentData.best_posting_times as BestPostingTimes;
    }
    
    const bestHoursWithTimezone = (data.best_hours || []).map(hourData => ({
      ...hourData,
      localHour: convertUTCHourToLocalHour(hourData.hour),
      displayTime: formatHourWithTimezone(convertUTCHourToLocalHour(hourData.hour))
    }));
    
    return {
      bestDays: data.best_days || [],
      bestHours: bestHoursWithTimezone
    };
  };

  const getDayPerformanceData = () => {
    if (!currentData?.day_performance) return [];
    
    const dayPerf = currentData.day_performance;
    
    if (isTikTok) {
      const avgEngagementByDay = dayPerf.avg_engagement_by_day || {};
      const postsByDay = dayPerf.posts_by_day || {};
      
      return Object.entries(avgEngagementByDay).map(([day, avgEngagement]) => ({
        day,
        count: postsByDay[day] || 0,
        avgEngagement: Number((avgEngagement as number || 0).toFixed(1)),
        totalEngagement: Number(((avgEngagement as number || 0) * (postsByDay[day] || 0)).toFixed(1))
      }));
    }
    
    if (Array.isArray(dayPerf)) {
      return dayPerf.map(item => ({
        day: item.day || item.weekday,
        count: item.count || item.posts_count || 0,
        avgEngagement: Number((item.avg_engagement || 0).toFixed(1)),
        totalEngagement: Number((item.total_engagement || 0).toFixed(1))
      }));
    }
    
    return Object.entries(dayPerf as DayPerformance).map(([day, data]) => ({
      day,
      count: data.count,
      avgEngagement: Number((data.avg_engagement || 0).toFixed(1)),
      totalEngagement: Number((data.total_engagement || 0).toFixed(1))
    }));
  };

  const getHourlyPerformanceData = () => {
    if (!currentData?.hourly_performance) return [];
    
    const hourlyPerf = currentData.hourly_performance;
    
    if (isTikTok) {
      const avgEngagementByHour = hourlyPerf.avg_engagement_by_hour || {};
      const hourlyDistribution = hourlyPerf.hourly_distribution || {};
      
      return Object.entries(avgEngagementByHour).map(([hour, avgEngagement]) => ({
        hour: `${hour}:00`,
        count: hourlyDistribution[hour] || 0,
        avgEngagement: Number((avgEngagement as number || 0).toFixed(1)),
        totalEngagement: Number(((avgEngagement as number || 0) * (hourlyDistribution[hour] || 0)).toFixed(1))
      })).sort((a, b) => parseInt(a.hour) - parseInt(b.hour));
    }
    
    if (Array.isArray(hourlyPerf)) {
      return hourlyPerf.map(item => ({
        hour: `${item.hour}:00`,
        count: item.count || item.posts_count || 0,
        avgEngagement: Number((item.avg_engagement || 0).toFixed(1)),
        totalEngagement: Number((item.total_engagement || 0).toFixed(1))
      })).sort((a, b) => parseInt(a.hour) - parseInt(b.hour));
    }
    
    return Object.entries(hourlyPerf as HourlyPerformance).map(([hour, data]) => ({
      hour: `${hour}:00`,
      count: data.count,
      avgEngagement: Number((data.avg_engagement || 0).toFixed(1)),
      totalEngagement: Number((data.total_engagement || 0).toFixed(1))
    })).sort((a, b) => parseInt(a.hour) - parseInt(b.hour));
  };

  const engagementData = [
    { metric: 'Likes', value: effectiveAvgLikes, color: '#EF4444', icon: Heart },
    { metric: 'Comments', value: effectiveAvgComments, color: '#3B82F6', icon: MessageCircle },
    { metric: 'Views', value: effectiveAvgViews, color: '#10B981', icon: Eye },
  ];

  const rawBestTimes = getBestPostingTimesData();
  const timezoneAbbr = getTimezoneAbbreviation();

  // Use computedStats for best days/hours when available
  const bestDays = computedStats ? computedStats.bestDays : rawBestTimes.bestDays;
  const bestHours = computedStats 
    ? computedStats.bestHours.map(h => ({
        ...h,
        localHour: convertUTCHourToLocalHour(h.hour),
        displayTime: formatHourWithTimezone(convertUTCHourToLocalHour(h.hour)),
      }))
    : rawBestTimes.bestHours;

  // Use computedStats for performance tables when available
  const dayPerformanceData = computedStats ? computedStats.dayPerformance : getDayPerformanceData();
  const hourlyPerformanceData = computedStats ? computedStats.hourlyPerformance : getHourlyPerformanceData();

  const maxValue = Math.max(...engagementData.map(item => item.value));

  return (
    <div className="space-y-6 overflow-hidden">
      {/* Header */}
      <div className="px-1">
        <h2 className="text-2xl font-bold text-foreground mb-2">How People Interact</h2>
        <p className="text-muted-foreground">See how your audience engages with your content</p>
      </div>
      
      {/* Consolidated Engagement Overview */}
      <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-6 min-h-0">
        <h3 className="text-lg font-bold mb-6 text-foreground flex items-center gap-2">
          <div className="w-8 h-8 border-2 border-foreground bg-muted flex items-center justify-center">
            <BarChart3 className="w-4 h-4 text-foreground" />
          </div>
          Engagement Overview
        </h3>
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
          {/* Average Metrics Column */}
          <div className="space-y-6">
            <h4 className="text-sm font-bold text-muted-foreground uppercase tracking-wide">Average Per Post</h4>
            {engagementData.map((item) => {
              const percentage = maxValue > 0 ? (item.value / maxValue) * 100 : 0;
              const Icon = item.icon;
              
              return (
                <div key={item.metric} className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 border-2 border-foreground bg-muted flex items-center justify-center flex-shrink-0">
                    <Icon className="w-5 h-5" style={{ color: item.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-foreground font-medium truncate">{item.metric}</span>
                      <span className="text-foreground font-bold flex-shrink-0 ml-2">{formatNumber(item.value)}</span>
                    </div>
                    <div className="w-full bg-muted h-2 border border-foreground">
                      <div 
                        className="h-full transition-all duration-1000 ease-out"
                        style={{ 
                          width: `${percentage}%`,
                          backgroundColor: item.color
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Totals Column */}
          <div className="space-y-4">
            <h4 className="text-sm font-bold text-muted-foreground uppercase tracking-wide">Totals</h4>
            <div className="flex justify-between items-center p-4 bg-muted border border-foreground min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <Heart className="w-4 h-4 text-red-500 flex-shrink-0" />
                <span className="text-foreground truncate">Total Likes</span>
              </div>
              <span className="font-bold text-foreground flex-shrink-0 ml-2">{formatNumber(effectiveTotalLikes)}</span>
            </div>
            <div className="flex justify-between items-center p-4 bg-muted border border-foreground min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <MessageCircle className="w-4 h-4 text-blue-500 flex-shrink-0" />
                <span className="text-foreground truncate">Total Comments</span>
              </div>
              <span className="font-bold text-foreground flex-shrink-0 ml-2">{formatNumber(effectiveTotalComments)}</span>
            </div>
            <div className="flex justify-between items-center p-4 bg-muted border border-foreground min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <Eye className="w-4 h-4 text-green-600 flex-shrink-0" />
                <span className="text-foreground truncate">Total Views</span>
              </div>
              <span className="font-bold text-foreground flex-shrink-0 ml-2">{formatNumber(effectiveTotalViews)}</span>
            </div>
            <div className="flex justify-between items-center p-4 bg-primary/10 border-2 border-foreground min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <TrendingUp className="w-4 h-4 text-primary flex-shrink-0" />
                <span className="text-foreground font-medium truncate">Engagement Rate</span>
              </div>
              <span className="font-bold text-foreground flex-shrink-0 ml-2">
                {isYouTube 
                  ? calculateEngagementRate(effectiveAvgLikes, effectiveAvgComments, ytData?.subscriber_count)
                  : isTikTok
                  ? calculateEngagementRate(effectiveAvgLikes, effectiveAvgComments, ttData?.follower_count)
                  : calculateEngagementRate(effectiveAvgLikes, effectiveAvgComments, igData?.followers_count)
                }%
              </span>
            </div>
          </div>
        </div>
      </Card>

      {/* Best Posting Times */}
      {(bestDays.length > 0 || bestHours.length > 0) && (
        <div className="overflow-hidden">
          <h3 className="text-xl font-bold text-foreground mb-4 px-1">When to Post</h3>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {bestDays.length > 0 && (
              <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-6 min-h-0">
                <h4 className="text-lg font-bold mb-4 text-foreground flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-green-600 flex-shrink-0" />
                  Best Days to Post
                </h4>
                <div className="w-full h-72 min-h-0">
                  <ChartContainer config={chartConfig} className="h-full w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <RechartsBarChart data={bestDays} margin={{ top: 10, right: 20, left: 10, bottom: 40 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis 
                          dataKey="weekday" 
                          stroke="hsl(var(--muted-foreground))"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                          interval={0}
                          angle={-45}
                          textAnchor="end"
                          height={50}
                          tickFormatter={(value: string) => value?.slice(0, 3)}
                        />
                        <YAxis 
                          stroke="hsl(var(--muted-foreground))"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={(value) => `${value}%`}
                          width={50}
                        />
                        <ChartTooltip 
                          content={<ChartTooltipContent />}
                        />
                        <Bar 
                          dataKey="avg_engagement" 
                          fill="#10B981" 
                          radius={[4, 4, 0, 0]}
                          stroke="hsl(var(--foreground))"
                          strokeWidth={1}
                        />
                      </RechartsBarChart>
                    </ResponsiveContainer>
                  </ChartContainer>
                </div>
              </Card>
            )}

            {bestHours.length > 0 && (
              <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-6 min-h-0">
                <h4 className="text-lg font-bold mb-4 text-foreground flex items-center gap-2">
                  <Clock className="w-5 h-5 text-blue-500 flex-shrink-0" />
                  Best Hours to Post ({timezoneAbbr})
                </h4>
                <div className="w-full h-72 min-h-0">
                  <ChartContainer config={chartConfig} className="h-full w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <RechartsBarChart data={bestHours} margin={{ top: 10, right: 20, left: 10, bottom: 40 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis 
                          dataKey="displayTime" 
                          stroke="hsl(var(--muted-foreground))"
                          angle={-45}
                          textAnchor="end"
                          height={50}
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                          interval={0}
                          tickFormatter={(value: string) => value?.replace(` (${timezoneAbbr})`, '')}
                        />
                        <YAxis 
                          stroke="hsl(var(--muted-foreground))"
                          fontSize={11}
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={(value) => `${value}%`}
                          width={50}
                        />
                        <ChartTooltip 
                          content={<ChartTooltipContent />}
                        />
                        <Bar 
                          dataKey="avg_engagement" 
                          fill="#3B82F6" 
                          radius={[4, 4, 0, 0]}
                          stroke="hsl(var(--foreground))"
                          strokeWidth={1}
                        />
                      </RechartsBarChart>
                    </ResponsiveContainer>
                  </ChartContainer>
                </div>
              </Card>
            )}
          </div>
        </div>
      )}


      {/* Performance Analysis - hidden behind toggle */}
      {(account.platform === 'instagram' || account.platform === 'tiktok') && (dayPerformanceData.length > 0 || hourlyPerformanceData.length > 0) && (
        <Collapsible>
          <CollapsibleTrigger className="w-full">
            <div className="flex items-center justify-between p-3 border-2 border-foreground bg-muted hover:bg-muted/80 transition-colors cursor-pointer">
              <span className="text-sm font-bold text-foreground">Show detailed data</span>
              <ChevronDown className="w-4 h-4 text-foreground transition-transform duration-200 [&[data-state=open]]:rotate-180" />
            </div>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="grid grid-cols-1 gap-6 pt-4">
              {/* Day Performance */}
              {dayPerformanceData.length > 0 && (
                <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-6 overflow-hidden">
                  <h4 className="text-lg font-bold mb-4 text-foreground">Which days get the most attention</h4>
                  <div className="overflow-x-auto">
                    <div className="min-w-full overflow-hidden border-2 border-foreground">
                      <Table>
                        <TableHeader>
                          <TableRow className="border-foreground bg-muted">
                            <TableHead className="text-foreground font-bold whitespace-nowrap">Day</TableHead>
                            <TableHead className="text-foreground font-bold whitespace-nowrap">Posts</TableHead>
                            <TableHead className="text-foreground font-bold whitespace-nowrap">Avg Popularity</TableHead>
                            <TableHead className="text-foreground font-bold whitespace-nowrap">Total Popularity</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {dayPerformanceData.map((day) => (
                            <TableRow key={day.day} className="border-foreground hover:bg-muted">
                              <TableCell className="text-foreground font-bold whitespace-nowrap">{day.day}</TableCell>
                              <TableCell className="text-muted-foreground whitespace-nowrap">{day.count}</TableCell>
                              <TableCell className="text-muted-foreground whitespace-nowrap">{day.avgEngagement}%</TableCell>
                              <TableCell className="text-muted-foreground whitespace-nowrap">{day.totalEngagement}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                </Card>
              )}

              {/* Hourly Performance Chart */}
              {hourlyPerformanceData.length > 0 && (
                <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-6 min-h-0">
                  <h4 className="text-lg font-bold mb-4 text-foreground">Best times of day</h4>
                  <div className="w-full h-64 min-h-0">
                    <ChartContainer config={chartConfig} className="h-full w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={hourlyPerformanceData} margin={{ top: 10, right: 30, left: 20, bottom: 30 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                          <XAxis 
                            dataKey="hour" 
                            stroke="hsl(var(--muted-foreground))"
                            fontSize={12}
                            tickLine={false}
                            axisLine={false}
                            interval="preserveStartEnd"
                          />
                          <YAxis 
                            stroke="hsl(var(--muted-foreground))"
                            fontSize={12}
                            tickLine={false}
                            axisLine={false}
                            tickFormatter={(value) => `${value}%`}
                            width={50}
                          />
                          <ChartTooltip content={<ChartTooltipContent />} />
                          <Line 
                            type="monotone" 
                            dataKey="avgEngagement" 
                            stroke="#EF4444" 
                            strokeWidth={3}
                            dot={{ fill: '#EF4444', strokeWidth: 2, r: 4, stroke: 'hsl(var(--foreground))' }}
                            activeDot={{ r: 6, stroke: 'hsl(var(--foreground))', strokeWidth: 2, fill: '#EF4444' }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </ChartContainer>
                  </div>
                </Card>
              )}
            </div>
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  );
};
