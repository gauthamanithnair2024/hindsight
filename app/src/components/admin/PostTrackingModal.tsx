import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatNumber } from '@/utils/accountUtils';
import { Calendar, TrendingUp, TrendingDown, Activity, Clock } from 'lucide-react';
import { formatDistanceToNow, differenceInDays, parseISO, format } from 'date-fns';
import { PostingCalendar } from './PostingCalendar';

interface PostTrackingModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientId: string;
}

interface AccountPostingData {
  platform: string;
  username: string;
  platform_user_id: string;
  total_posts: number;
  last_post_date?: string;
  avg_posts_per_day: number;
  posting_frequency: 'High' | 'Medium' | 'Low' | 'Inactive';
  days_since_last_post: number;
  posts_this_month: number;
  posts_last_month: number;
  growth_trend: 'up' | 'down' | 'stable';
  historical_data?: any[]; // Raw historical data with posts
  daily_posting_data?: { [date: string]: number }; // Daily posting counts
}

export function PostTrackingModal({ isOpen, onClose, clientId }: PostTrackingModalProps) {
  const [selectedPlatform, setSelectedPlatform] = useState<'all' | 'instagram' | 'youtube' | 'tiktok'>('all');

  const { data: accountsData, isLoading } = useQuery({
    queryKey: ['post-tracking-data', clientId],
    queryFn: async () => {
      // First get all social accounts for this client
      const { data: socialAccounts } = await supabase
        .from('social_accounts')
        .select('platform, platform_user_id, username')
        .eq('client_id', clientId)
        .eq('status', 'active');

      if (!socialAccounts || socialAccounts.length === 0) {
        return [];
      }

      const processedData: AccountPostingData[] = [];

      // Process each social account and get their historical data
      for (const account of socialAccounts) {
        const { platform, platform_user_id, username } = account;
        
        if (!platform_user_id) continue;

        let historicalData: any[] = [];

        // Fetch all historical data for this account within the last 60 days
        const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();
        
        if (platform === 'instagram') {
          const { data } = await supabase
            .from('instagram_account_data')
            .select('total_posts, username, created_at, updated_at, new_posts_number')
            .eq('platform_user_id', platform_user_id)
            .gte('created_at', sixtyDaysAgo)
            .order('created_at', { ascending: true })
            .limit(1000);
          historicalData = data || [];
          console.log('Instagram historical data for', username, ':', historicalData.length, 'entries');
        } else if (platform === 'youtube') {
          const { data } = await supabase
            .from('youtube_account_data')
            .select('total_posts, username, created_at, updated_at, new_posts_number')
            .eq('platform_user_id', platform_user_id)
            .gte('created_at', sixtyDaysAgo)
            .order('created_at', { ascending: true })
            .limit(1000);
          historicalData = data || [];
          console.log('YouTube historical data for', username, ':', historicalData.length, 'entries');
        } else if (platform === 'tiktok') {
          const { data } = await supabase
            .from('tiktok_account_data')
            .select('total_posts, username, created_at, updated_at, new_posts_number')
            .eq('platform_user_id', platform_user_id)
            .gte('created_at', sixtyDaysAgo)
            .order('created_at', { ascending: true })
            .limit(1000);
          historicalData = data || [];
          console.log('TikTok historical data for', username, ':', historicalData.length, 'entries');
        }

        if (historicalData.length === 0) {
          // No data for this account
          processedData.push({
            platform,
            username: username || 'Unknown',
            platform_user_id,
            total_posts: 0,
            last_post_date: undefined,
            avg_posts_per_day: 0,
            posting_frequency: 'Inactive',
            days_since_last_post: 0,
            posts_this_month: 0,
            posts_last_month: 0,
            growth_trend: 'stable',
            historical_data: []
          });
          continue;
        }

        // Use new_posts_number directly for daily posting data
        const dailyPostingData: { [date: string]: number } = {};
        
        historicalData.forEach(entry => {
          const newPostsNumber = entry.new_posts_number || 0;
          
          if (newPostsNumber > 0) {
            const entryDate = format(new Date(entry.created_at), 'yyyy-MM-dd');
            dailyPostingData[entryDate] = newPostsNumber;
          }
        });

        // Calculate metrics from daily posting data
        const latestData = historicalData[historicalData.length - 1];
        const totalPosts = latestData.total_posts || 0;
        const totalDaysWithPosts = Object.keys(dailyPostingData).length;
        const totalPostsFromDifferences = Object.values(dailyPostingData).reduce((sum, count) => sum + count, 0);
        
        // Calculate average posts per day
        const daysSinceFirst = historicalData.length > 1 ? 
          Math.max(1, differenceInDays(
            parseISO(latestData.created_at), 
            parseISO(historicalData[0].created_at)
          )) : 1;
        
        const avgPostsPerDay = totalPostsFromDifferences / daysSinceFirst;

        // Determine posting frequency
        let postingFrequency: 'High' | 'Medium' | 'Low' | 'Inactive' = 'Inactive';
        if (avgPostsPerDay >= 1) postingFrequency = 'High';
        else if (avgPostsPerDay >= 0.3) postingFrequency = 'Medium';
        else if (avgPostsPerDay >= 0.1) postingFrequency = 'Low';

        // Calculate growth trend
        let growthTrend: 'up' | 'down' | 'stable' = 'stable';
        if (historicalData.length >= 2) {
          const recent = historicalData[historicalData.length - 1];
          const previous = historicalData[historicalData.length - 2];
          const recentPosts = recent.total_posts || 0;
          const previousPosts = previous.total_posts || 0;
          
          if (recentPosts > previousPosts) growthTrend = 'up';
          else if (recentPosts < previousPosts) growthTrend = 'down';
        }

        // Calculate monthly posts
        const currentMonth = new Date().getMonth() + 1;
        const currentYear = new Date().getFullYear();
        const lastMonth = currentMonth === 1 ? 12 : currentMonth - 1;
        const lastMonthYear = currentMonth === 1 ? currentYear - 1 : currentYear;
        
        const thisMonthKey = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;
        const lastMonthKey = `${lastMonthYear}-${String(lastMonth).padStart(2, '0')}`;
        
        let postsThisMonth = 0;
        let postsLastMonth = 0;
        
        Object.entries(dailyPostingData).forEach(([date, count]) => {
          const monthKey = date.substring(0, 7);
          if (monthKey === thisMonthKey) postsThisMonth += count;
          if (monthKey === lastMonthKey) postsLastMonth += count;
        });

        processedData.push({
          platform,
          username: latestData.username || username || 'Unknown',
          platform_user_id,
          total_posts: totalPosts,
          last_post_date: undefined,
          avg_posts_per_day: Number(avgPostsPerDay.toFixed(2)),
          posting_frequency: postingFrequency,
          days_since_last_post: 0,
          posts_this_month: postsThisMonth,
          posts_last_month: postsLastMonth,
          growth_trend: growthTrend,
          historical_data: historicalData, // Keep raw data
          daily_posting_data: dailyPostingData // Add processed daily data
        });
      }

      return processedData;
    },
    enabled: isOpen && !!clientId
  });

  const filteredData = accountsData?.filter(account => 
    selectedPlatform === 'all' || account.platform === selectedPlatform
  ) || [];

  const getFrequencyBadgeColor = (frequency: string) => {
    switch (frequency) {
      case 'High': return 'bg-green-500';
      case 'Medium': return 'bg-yellow-500';
      case 'Low': return 'bg-orange-500';
      case 'Inactive': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'up': return <TrendingUp className="h-4 w-4 text-green-500" />;
      case 'down': return <TrendingDown className="h-4 w-4 text-red-500" />;
      default: return <Activity className="h-4 w-4 text-gray-500" />;
    }
  };

  // Calculate summary statistics
  const totalAccounts = filteredData.length;
  const activeAccounts = filteredData.filter(a => a.posting_frequency !== 'Inactive').length;
  const avgPostsPerDay = filteredData.reduce((sum, a) => sum + a.avg_posts_per_day, 0) / Math.max(totalAccounts, 1);
  const recentlyActiveAccounts = filteredData.filter(a => a.days_since_last_post <= 7).length;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl max-h-[95vh] p-0 bg-gray-900 border-gray-700">
        <Tabs value={selectedPlatform} onValueChange={(value) => setSelectedPlatform(value as any)} className="flex flex-col h-full">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-700">
            <DialogTitle className="text-xl font-semibold text-white flex items-center gap-3">
              <Activity className="h-6 w-6 text-blue-400" />
              Post Tracking Analytics
            </DialogTitle>
            <TabsList className="bg-gray-800 border-gray-700">
              <TabsTrigger value="all" className="data-[state=active]:bg-gray-700 text-white">All</TabsTrigger>
              <TabsTrigger value="instagram" className="data-[state=active]:bg-gray-700 text-white">Instagram</TabsTrigger>
              <TabsTrigger value="youtube" className="data-[state=active]:bg-gray-700 text-white">YouTube</TabsTrigger>
              <TabsTrigger value="tiktok" className="data-[state=active]:bg-gray-700 text-white">TikTok</TabsTrigger>
            </TabsList>
          </div>

          {/* Content */}
          <div className="flex flex-col flex-1 overflow-hidden">
            {/* Quick Stats Bar */}
            <div className="flex items-center justify-around p-4 bg-gray-800/50 border-b border-gray-700">
              <div className="text-center">
                <div className="text-2xl font-bold text-white">{totalAccounts}</div>
                <div className="text-xs text-gray-400">Total Accounts</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-400">{activeAccounts}</div>
                <div className="text-xs text-gray-400">Active ({totalAccounts > 0 ? ((activeAccounts / totalAccounts) * 100).toFixed(0) : 0}%)</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-400">{avgPostsPerDay.toFixed(1)}</div>
                <div className="text-xs text-gray-400">Avg Posts/Day</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-400">{filteredData.filter(a => a.posting_frequency === 'Inactive').length}</div>
                <div className="text-xs text-gray-400">At Risk</div>
              </div>
            </div>

            {/* Main Content */}
            <TabsContent value={selectedPlatform} className="flex-1 p-6 overflow-hidden m-0">
              {isLoading ? (
                <div className="flex items-center justify-center h-full">
                  <div className="text-white">Loading post tracking data...</div>
                </div>
              ) : (
                <PostingCalendar 
                  accountsData={filteredData} 
                  selectedPlatform={selectedPlatform}
                />
              )}
            </TabsContent>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}