import { useState, useEffect } from 'react';
import FloatingDecorations from '@/components/ui/floating-decorations';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { MessageSquare, Info, Tag, RefreshCw, Download, BarChart3, LayoutGrid, List } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import jsPDF from 'jspdf';
import { toast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { SidebarInset, SidebarTrigger } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { AddAccountForm } from '@/components/dashboard/AddAccountForm';
import { AccountsList } from '@/components/dashboard/AccountsList';
import { StatsCards } from '@/components/dashboard/StatsCards';
import { ImportantInfoDialog } from '@/components/dashboard/ImportantInfoDialog';
import { TagManager } from '@/components/dashboard/TagManager';
import { TagFilter } from '@/components/dashboard/TagFilter';
import { useNavigate } from 'react-router-dom';
import { BannerDisplay } from '@/components/layout/BannerDisplay';
import { YouTubeAccountData } from '@/types/youtubeTypes';
import { useWhitelabel } from '@/hooks/useWhitelabel';
import { useClientFilteredAccountIds } from '@/hooks/useClientFilteredAccountIds';
// Updated interface for the optimized account summary view
interface AccountSummary {
  account_id: string;
  username: string;
  platform: string;
  client_id: string;
  status: string;
  account_created_at: string;
  total_posts: number | null;
  engagement_rate: number | null;
  follower_count: number | null;
  total_views: number | null;
  profile_picture_url: string | null;
  display_name: string | null;
  platform_user_id: string | null; // Now properly included from the view
}
const Dashboard = () => {
  const {
    user
  } = useAuth();
  const whitelabel = useWhitelabel();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { filteredAccountIds: clientFilteredAccountIds } = useClientFilteredAccountIds();

  // Real-time subscription to social_accounts table
  useEffect(() => {
    if (!user?.id) return;
    console.log('Setting up real-time subscription for social_accounts');
    const channel = supabase.channel('social-accounts-changes').on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'social_accounts',
      filter: `client_id=eq.${user.id}`
    }, (payload) => {
      console.log('Real-time update received:', payload);

      // Invalidate and refetch accounts data when social_accounts changes
      queryClient.invalidateQueries({
        queryKey: ['social-accounts-with-data', user.id]
      });
      queryClient.invalidateQueries({
        queryKey: ['current-period-stats', user.id]
      });
      queryClient.invalidateQueries({
        queryKey: ['previous-period-stats', user.id]
      });

      // Show toast when account processing completes (platform_user_id gets updated) or when status_text changes to full
      if (payload.eventType === 'UPDATE' && payload.new) {
        const newRow = payload.new as { platform_user_id?: string; status_text?: string; username?: string };
        const oldRow = payload.old as { platform_user_id?: string; status_text?: string } | undefined;
        const username = newRow?.username;

        // Case 1: platform_user_id just got set (initial link)
        if (newRow?.platform_user_id && !oldRow?.platform_user_id) {
          const statusText = newRow?.status_text ?? null;
          if (statusText === 'temp') {
            toast({
              title: 'Tracking in progress',
              description: `@${username ?? 'Account'} is being indexed. Full analytics will appear when processing completes.`
            });
          } else if (statusText === 'full') {
            toast({
              title: 'Full analytics available',
              description: `@${username ?? 'Account'} is now ready with full analytics data!`
            });
          } else if (statusText === 'failed') {
            toast({
              title: 'Tracking failed',
              description: `@${username ?? 'Account'} could not be processed. Please try again or contact support.`,
              variant: 'destructive'
            });
          }
        }
        // Case 2: status_text changed to 'full' (e.g. from 'temp' when full data is added later)
        else if (newRow?.status_text === 'full' && oldRow?.status_text !== 'full') {
          toast({
            title: 'Full analytics available',
            description: `@${username ?? 'Account'} is now ready with full analytics data!`
          });
        }
      }
    }).subscribe();
    return () => {
      console.log('Cleaning up real-time subscription');
      supabase.removeChannel(channel);
    };
  }, [user?.id, queryClient]);

  const [isAddAccountOpen, setIsAddAccountOpen] = useState(false);
  const [isTagManagerOpen, setIsTagManagerOpen] = useState(false);
  const [selectedDateRange, setSelectedDateRange] = useState('Last Day');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [importantInfoOpen, setImportantInfoOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  // Helper function to get date range
  const getDateRange = (range: string) => {
    const now = new Date();
    const endDate = now.toISOString();
    let startDate: string;
    let previousPeriodStart: string;
    let previousPeriodEnd: string;
    switch (range) {
      case 'Last Day':
        const dayAgo = new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000);
        startDate = dayAgo.toISOString();
        const twoDaysAgo = new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000);
        previousPeriodStart = twoDaysAgo.toISOString();
        previousPeriodEnd = dayAgo.toISOString();
        break;
      case 'Last Week':
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        startDate = weekAgo.toISOString();
        const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
        previousPeriodStart = twoWeeksAgo.toISOString();
        previousPeriodEnd = weekAgo.toISOString();
        break;
      case 'Last Month':
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        startDate = monthAgo.toISOString();
        const twoMonthsAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);
        previousPeriodStart = twoMonthsAgo.toISOString();
        previousPeriodEnd = monthAgo.toISOString();
        break;
      case 'Last 3 Months':
        const threeMonthsAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        startDate = threeMonthsAgo.toISOString();
        const sixMonthsAgo = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
        previousPeriodStart = sixMonthsAgo.toISOString();
        previousPeriodEnd = threeMonthsAgo.toISOString();
        break;
      case 'All Time':
        const fiveYearsAgo = new Date(now.getTime() - 5 * 365 * 24 * 60 * 60 * 1000);
        startDate = fiveYearsAgo.toISOString();
        const tenYearsAgo = new Date(now.getTime() - 10 * 365 * 24 * 60 * 60 * 1000);
        previousPeriodStart = tenYearsAgo.toISOString();
        previousPeriodEnd = fiveYearsAgo.toISOString();
        break;
      default:
        const defaultWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        startDate = defaultWeekAgo.toISOString();
        const defaultTwoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
        previousPeriodStart = defaultTwoWeeksAgo.toISOString();
        previousPeriodEnd = defaultWeekAgo.toISOString();
    }
    return {
      startDate,
      endDate,
      previousPeriodStart,
      previousPeriodEnd
    };
  };

  // Fetch subscription limits directly from Razorpay subscriptions
  const {
    data: subscriptionLimits
  } = useQuery({
    queryKey: ['subscription-limits', user?.id],
    queryFn: async () => {
      if (!user?.id) return {
        maxAccounts: 1,
        hasActiveSubscription: false
      };

      // Check for active Razorpay subscription directly from database (including cancelled but not expired)
      const {
        data: subscriptionData,
        error: subscriptionError
      } = await supabase.from('user_subscriptions').select('accounts_count, status, subscription_end').eq('user_id', user.id).in('status', ['active', 'cancelled']).gte('subscription_end', new Date().toISOString()).order('created_at', {
        ascending: false
      }).limit(1).maybeSingle();
      if (!subscriptionError && subscriptionData) {
        return {
          maxAccounts: subscriptionData.accounts_count || 1,
          hasActiveSubscription: true
        };
      }

      // Fallback to default free plan
      return {
        maxAccounts: 1,
        hasActiveSubscription: false
      };
    },
    enabled: !!user?.id
  });

  // Fetch user's social accounts with optimized data using the new view.
  // Post count on cards = summary total_posts from v_account_summaries (platform account data).
  const {
    data: accountsWithData,
    isLoading: accountsLoading,
    refetch: refetchAccounts
  } = useQuery({
    queryKey: ['social-accounts-with-data', user?.id],
    queryFn: async () => {
      console.log('Fetching optimized social accounts for user:', user?.id);

      const {
        data: accounts,
        error: accountsError
      } = await supabase.from('v_account_summaries').select('*').eq('client_id', user?.id);
      if (accountsError) {
        console.error('Error fetching optimized accounts data:', accountsError);
        throw accountsError;
      }
      if (!accounts?.length) return [];

      return accounts.map((account: { account_id: string; username: string; platform: string; status: string; status_text?: string | null; account_created_at: string; platform_user_id: string; display_name: string; biography: string; follower_count: number; total_posts: number; total_views: number; engagement_rate: number; profile_picture_url: string }) => {
        const posts = account.total_posts ?? 0;
        return {
          id: account.account_id,
          username: account.username,
          platform: account.platform,
          status: account.status,
          created_at: account.account_created_at,
          platform_user_id: account.platform_user_id,
          status_text: account.status_text ?? undefined,
          instagramData: account.platform === 'instagram' ? {
            id: account.account_id,
            username: account.username,
            full_name: account.display_name,
            biography: account.biography,
            followers_count: account.follower_count,
            following_count: null,
            is_verified: null,
            link_in_bio: null,
            total_posts: posts,
            total_views: account.total_views,
            avg_likes: null,
            engagement_rate: account.engagement_rate,
            profile_picture_url: account.profile_picture_url,
            created_at: account.account_created_at
          } : null,
          youtubeData: account.platform === 'youtube' ? {
            id: account.account_id,
            username: account.username,
            full_name: account.display_name,
            biography: account.biography,
            subscriber_count: account.follower_count,
            total_posts: posts,
            total_views: account.total_views,
            total_likes: null,
            total_comments: null,
            avg_likes: null,
            engagement_rate: account.engagement_rate,
            profile_picture_url: account.profile_picture_url,
            created_at: account.account_created_at
          } : null,
          tiktokData: account.platform === 'tiktok' ? {
            id: account.account_id,
            username: account.username,
            nickname: account.display_name,
            signature: account.biography,
            follower_count: account.follower_count,
            total_posts: posts,
            total_views: account.total_views,
            total_likes: null,
            total_comments: null,
            avatar_larger: account.profile_picture_url,
            profile_picture_url: account.profile_picture_url,
            created_at: account.account_created_at
          } : null
        };
      });
    },
    enabled: !!user?.id
  });

  // Apply client tag filter: when a client is selected, show only accounts with that tag
  const effectiveAccountsWithData = clientFilteredAccountIds === null
    ? accountsWithData
    : (accountsWithData ?? []).filter((a) => clientFilteredAccountIds?.includes(a.id));

  // Fetch current period stats - uses LATEST data for each account (ensures consistency with individual account displays)
  const {
    data: currentStats,
    isLoading: currentStatsLoading
  } = useQuery({
    queryKey: ['current-period-stats', user?.id, clientFilteredAccountIds, selectedDateRange, selectedTagIds],
    queryFn: async () => {
      if (!user?.id) {
        return {
          totalFollowers: 0,
          totalViews: 0,
          totalPosts: 0
        };
      }
      // NOTE: No date filtering for current stats - we always want the latest data

      // First, get ONLY currently active social accounts
      const {
        data: activeSocialAccounts,
        error: accountsError
      } = await supabase.from('social_accounts').select('id, platform_user_id, username').eq('client_id', user.id).eq('status', 'active').not('platform_user_id', 'is', null);
      if (accountsError) {
        console.error('Error fetching active social accounts:', accountsError);
        throw accountsError;
      }
      if (!activeSocialAccounts || activeSocialAccounts.length === 0) {
        return {
          totalFollowers: 0,
          totalViews: 0,
          totalPosts: 0
        };
      }

      // Filter by client tag first (when a client is selected in sidebar)
      let workingAccounts = activeSocialAccounts;
      if (clientFilteredAccountIds != null && clientFilteredAccountIds.length > 0) {
        workingAccounts = activeSocialAccounts.filter((acc) => clientFilteredAccountIds.includes(acc.id));
      } else if (clientFilteredAccountIds != null && clientFilteredAccountIds.length === 0) {
        return { totalFollowers: 0, totalViews: 0, totalPosts: 0 };
      }

      // Filter accounts by selected tags if any are selected
      let filteredAccountIds = workingAccounts.map((acc) => acc.id);
      if (selectedTagIds.length > 0) {
        const {
          data: taggedAccounts,
          error: tagError
        } = await supabase.from('account_tags').select('account_id').in('tag_id', selectedTagIds);
        if (tagError) {
          console.error('Error fetching tagged accounts:', tagError);
          throw tagError;
        }
        const taggedAccountIds = taggedAccounts.map((ta) => ta.account_id);
        filteredAccountIds = workingAccounts.filter((acc) => taggedAccountIds.includes(acc.id)).map((acc) => acc.id);
      }

      // Use the optimized summary view - data is already aggregated and filtered
      const {
        data: summaryData,
        error: summaryError
      } = await supabase.from('v_account_summaries').select('*').eq('client_id', user.id);
      if (summaryError) {
        console.error('Error fetching current period summary data:', summaryError);
        throw summaryError;
      }

      // Filter summary by filteredAccountIds (includes client tag + selectedTagIds filters)
      const filteredSummaryData = (summaryData || []).filter((account) => filteredAccountIds.includes(account.account_id));

      // Exclude temp accounts from views (stats still processing); use status_text from view
      const isTempStats = (acc: { status_text?: string | null }) => acc.status_text === 'temp';

      // Calculate totals: followers and posts include all; views exclude temp (stats still processing)
      const totalFollowers = filteredSummaryData.reduce((sum, account) => sum + (Number(account.follower_count) || 0), 0);
      const totalViews = filteredSummaryData.reduce((sum, account) => sum + (isTempStats(account as { status_text?: string | null }) ? 0 : (Number(account.total_views) || 0)), 0);
      const totalPosts = filteredSummaryData.reduce((sum, account) => sum + (Number(account.total_posts) || 0), 0);
      console.log('Current period stats calculated:', {
        totalFollowers,
        totalViews,
        totalPosts
      });
      return {
        totalFollowers,
        totalViews,
        totalPosts
      };
    },
    enabled: !!user?.id
  });

  // Fetch previous period stats for comparison
  const {
    data: previousStats,
    isLoading: previousStatsLoading
  } = useQuery({
    queryKey: ['previous-period-stats', user?.id, selectedDateRange, selectedTagIds, accountsWithData?.map((a: any) => a.id)],
    queryFn: async () => {
      if (!user?.id) {
        return {
          totalFollowers: 0,
          totalViews: 0,
          totalPosts: 0
        };
      }
      const {
        previousPeriodStart,
        previousPeriodEnd
      } = getDateRange(selectedDateRange);

      // First, get ONLY currently active social accounts (same as current period) including status_text
      const {
        data: activeSocialAccounts,
        error: accountsError
      } = await supabase.from('social_accounts').select('id, platform_user_id, username, status_text').eq('client_id', user.id).eq('status', 'active').not('platform_user_id', 'is', null);
      if (accountsError) {
        console.error('Error fetching active social accounts for previous period:', accountsError);
        throw accountsError;
      }
      if (!activeSocialAccounts || activeSocialAccounts.length === 0) {
        return {
          totalFollowers: 0,
          totalViews: 0,
          totalPosts: 0
        };
      }

      // Filter by client tag first (when a client is selected in sidebar)
      let workingAccounts = activeSocialAccounts;
      if (clientFilteredAccountIds != null && clientFilteredAccountIds.length > 0) {
        workingAccounts = activeSocialAccounts.filter((acc) => clientFilteredAccountIds.includes(acc.id));
      } else if (clientFilteredAccountIds != null && clientFilteredAccountIds.length === 0) {
        return { totalFollowers: 0, totalViews: 0, totalPosts: 0 };
      }

      // Filter accounts by selected tags if any are selected (same logic as current period)
      let filteredAccountIds = workingAccounts.map((acc) => acc.id);
      if (selectedTagIds.length > 0) {
        const {
          data: taggedAccounts,
          error: tagError
        } = await supabase.from('account_tags').select('account_id').in('tag_id', selectedTagIds);
        if (tagError) {
          console.error('Error fetching tagged accounts for previous period:', tagError);
          throw tagError;
        }
        const taggedAccountIds = taggedAccounts.map((ta) => ta.account_id);
        filteredAccountIds = workingAccounts.filter((acc) => taggedAccountIds.includes(acc.id)).map((acc) => acc.id);
      }

      // Get platform_user_ids for filtered accounts; exclude temp accounts from aggregation
      const filteredAccounts = activeSocialAccounts.filter((acc) => filteredAccountIds.includes(acc.id));
      const activePlatformUserIds = filteredAccounts.map((acc) => acc.platform_user_id);
      const tempPlatformUserIds = new Set((filteredAccounts as { status_text?: string | null; platform_user_id?: string | null }[]).filter((a) => a.status_text === 'temp').map((a) => a.platform_user_id).filter(Boolean));
      console.log('Active platform user IDs for previous period:', activePlatformUserIds);

      // Fetch Instagram data ONLY for currently active accounts within previous period
      const {
        data: instagramData,
        error: instagramError
      } = await supabase.from('instagram_account_data').select('platform_user_id, followers_count, total_views, total_posts, created_at, updated_at').in('platform_user_id', activePlatformUserIds).gte('created_at', previousPeriodStart).lte('created_at', previousPeriodEnd).order('updated_at', {
        ascending: false
      });
      if (instagramError) {
        console.error('Error fetching previous period Instagram data:', instagramError);
        return {
          totalFollowers: 0,
          totalViews: 0,
          totalPosts: 0
        };
      }

      // Fetch YouTube data ONLY for currently active accounts within previous period
      const {
        data: youtubeData,
        error: youtubeError
      } = await supabase.from('youtube_account_data').select('platform_user_id, subscriber_count, total_views, total_posts, created_at, updated_at').in('platform_user_id', activePlatformUserIds).gte('created_at', previousPeriodStart).lte('created_at', previousPeriodEnd).order('updated_at', {
        ascending: false
      });
      if (youtubeError) {
        console.error('Error fetching previous period YouTube data:', youtubeError);
      }

      // Fetch TikTok data ONLY for currently active accounts within previous period
      const {
        data: tiktokData,
        error: tiktokError
      } = await supabase.from('tiktok_account_data').select('platform_user_id, follower_count, total_views, total_posts, created_at, updated_at').in('platform_user_id', activePlatformUserIds).gte('created_at', previousPeriodStart).lte('created_at', previousPeriodEnd).order('updated_at', {
        ascending: false
      });
      if (tiktokError) {
        console.error('Error fetching previous period TikTok data:', tiktokError);
      }

      // Cross-reference: only include data that has a matching active social account; exclude temp accounts (stats still processing)
      const validInstagramData = instagramData?.filter((data) => activePlatformUserIds.includes(data.platform_user_id) && !tempPlatformUserIds.has(data.platform_user_id)) || [];
      const validYouTubeData = youtubeData?.filter((data) => activePlatformUserIds.includes(data.platform_user_id) && !tempPlatformUserIds.has(data.platform_user_id)) || [];
      const validTikTokData = tiktokData?.filter((data) => activePlatformUserIds.includes(data.platform_user_id) && !tempPlatformUserIds.has(data.platform_user_id)) || [];
      console.log('Valid Instagram data for previous period:', validInstagramData.length, 'entries');
      console.log('Valid YouTube data for previous period:', validYouTubeData.length, 'entries');
      console.log('Valid TikTok data for previous period:', validTikTokData.length, 'entries');

      // Get latest Instagram entries
      const latestInstagramEntries = validInstagramData.reduce((acc, curr) => {
        if (!acc[curr.platform_user_id] || new Date(curr.updated_at) > new Date(acc[curr.platform_user_id].updated_at)) {
          acc[curr.platform_user_id] = curr;
        }
        return acc;
      }, {} as Record<string, any>);

      // Get latest YouTube entries
      const latestYouTubeEntries = validYouTubeData.reduce((acc, curr) => {
        if (!acc[curr.platform_user_id] || new Date(curr.updated_at || '') > new Date(acc[curr.platform_user_id].updated_at || '')) {
          acc[curr.platform_user_id] = curr;
        }
        return acc;
      }, {} as Record<string, any>);

      // Get latest TikTok entries
      const latestTikTokEntries = validTikTokData.reduce((acc, curr) => {
        if (!acc[curr.platform_user_id] || new Date(curr.updated_at || '') > new Date(acc[curr.platform_user_id].updated_at || '')) {
          acc[curr.platform_user_id] = curr;
        }
        return acc;
      }, {} as Record<string, any>);

      // Combine Instagram, YouTube, and TikTok stats
      const instagramStats = Object.values(latestInstagramEntries).reduce((acc, curr: any) => ({
        totalFollowers: acc.totalFollowers + (curr.followers_count || 0),
        totalViews: acc.totalViews + (curr.total_views || 0),
        totalPosts: acc.totalPosts + (curr.total_posts || 0)
      }), {
        totalFollowers: 0,
        totalViews: 0,
        totalPosts: 0
      });
      const youtubeStats = Object.values(latestYouTubeEntries).reduce((acc, curr: any) => ({
        totalFollowers: acc.totalFollowers + (curr.subscriber_count || 0),
        totalViews: acc.totalViews + (Number(curr.total_views) || 0),
        totalPosts: acc.totalPosts + (curr.total_posts || 0)
      }), {
        totalFollowers: 0,
        totalViews: 0,
        totalPosts: 0
      });
      const tiktokStats = Object.values(latestTikTokEntries).reduce((acc, curr: any) => ({
        totalFollowers: acc.totalFollowers + (curr.follower_count || 0),
        totalViews: acc.totalViews + (Number(curr.total_views) || 0),
        totalPosts: acc.totalPosts + (curr.total_posts || 0)
      }), {
        totalFollowers: 0,
        totalViews: 0,
        totalPosts: 0
      });
      const result = {
        totalFollowers: instagramStats.totalFollowers + youtubeStats.totalFollowers + tiktokStats.totalFollowers,
        totalViews: instagramStats.totalViews + youtubeStats.totalViews + tiktokStats.totalViews,
        totalPosts: instagramStats.totalPosts + youtubeStats.totalPosts + tiktokStats.totalPosts
      };
      console.log('Previous period stats result:', result);
      return result;
    },
    enabled: !!user?.id
  });

  // Fetch account tags for filtering
  const { data: accountTagsData } = useQuery({
    queryKey: ['account-tags-for-filter', effectiveAccountsWithData?.map((a) => a.id)],
    queryFn: async () => {
      if (!effectiveAccountsWithData || effectiveAccountsWithData.length === 0) return {};

      const { data, error } = await supabase.
      from('account_tags').
      select('account_id, tag_id').
      in('account_id', effectiveAccountsWithData.map((a) => a.id));

      if (error) throw error;

      // Group by account_id
      const grouped = data.reduce((acc: Record<string, string[]>, item) => {
        if (!acc[item.account_id]) {
          acc[item.account_id] = [];
        }
        acc[item.account_id].push(item.tag_id);
        return acc;
      }, {});

      return grouped;
    },
    enabled: !!effectiveAccountsWithData && effectiveAccountsWithData.length > 0
  });

  // Filter accounts based on search query and tags
  const filteredAccounts = (effectiveAccountsWithData || []).filter((account) => {
    const matchesSearch = account.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
    account.instagramData?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    account.youtubeData?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    account.tiktokData?.nickname?.toLowerCase().includes(searchQuery.toLowerCase());

    // Filter by tags if any are selected
    if (selectedTagIds.length > 0) {
      const accountTags = accountTagsData?.[account.id] || [];
      const hasSelectedTag = selectedTagIds.some((tagId) => accountTags.includes(tagId));
      if (!hasSelectedTag) return false;
    }

    return matchesSearch;
  });

  // Sort accounts: newest added first (created_at descending)
  const sortedFilteredAccounts = [...filteredAccounts].sort((a, b) => {
    const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
    const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
    return bTime - aTime;
  });
  const handleAccountAdded = (username: string) => {
    // Close dialog and refetch accounts to show the newly added account
    setIsAddAccountOpen(false);
    refetchAccounts();
  };

  // Handle full refresh - only re-fetch from Supabase tables
  const handleFullRefresh = async () => {
    if (!user?.id) return;
    setIsRefreshing(true);
    try {
      // 1. First check for pending accounts (no platform_user_id) created more than 3 hours ago
      const threeHoursAgo = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
      const {
        data: pendingAccounts,
        error: pendingError
      } = await supabase.from('social_accounts').select('id, username, platform, created_at').eq('client_id', user.id).is('platform_user_id', null).lt('created_at', threeHoursAgo);
      if (pendingError) {
        console.error('Error checking pending accounts:', pendingError);
      } else if (pendingAccounts && pendingAccounts.length > 0) {
        // Remove old pending accounts
        const {
          error: deleteError
        } = await supabase.from('social_accounts').delete().in('id', pendingAccounts.map((acc) => acc.id));
        if (deleteError) {
          console.error('Error removing old pending accounts:', deleteError);
        } else {
          toast({
            title: "Pending accounts cleaned up",
            description: `Removed ${pendingAccounts.length} pending account(s) that were stuck for more than 3 hours.`,
            variant: "default"
          });
        }
      }

      // 2. Re-fetch data from Supabase tables only (no backend calls)
      await queryClient.invalidateQueries({
        queryKey: ['social-accounts-with-data']
      });
      await queryClient.invalidateQueries({
        queryKey: ['current-period-stats']
      });
      await queryClient.invalidateQueries({
        queryKey: ['previous-period-stats']
      });
      toast({
        title: "Data refreshed",
        description: "Account data has been refreshed from database.",
        variant: "default"
      });

      // Refresh the current route
      navigate(0);
    } catch (error) {
      console.error('Error during full refresh:', error);
      toast({
        title: "Refresh failed",
        description: "Failed to refresh accounts. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  // Export accounts snapshot to PDF - exports only the currently filtered accounts
  const handleExportToPDF = async () => {
    if (!filteredAccounts || filteredAccounts.length === 0) {
      toast({
        title: "No accounts to export",
        description: selectedTagIds.length > 0 ?
        "No accounts match your current tag filter. Try selecting different tags." :
        "Add some accounts first to create a snapshot.",
        variant: "default"
      });
      return;
    }

    // Use filtered accounts for export
    const accountsToExport = filteredAccounts;
    try {
      const pdf = new jsPDF();
      const pageWidth = pdf.internal.pageSize.width;
      const pageHeight = pdf.internal.pageSize.height;
      const margin = 15;
      let yPosition = margin;

      // Helper function to draw table borders
      const drawTableBorder = (startX: number, startY: number, width: number, height: number) => {
        pdf.setDrawColor(0, 0, 0);
        pdf.setLineWidth(0.1);
        pdf.rect(startX, startY, width, height);
      };

      // Helper function to add table cell
      const addTableCell = (text: string, x: number, y: number, width: number, height: number, isHeader: boolean = false) => {
        if (isHeader) {
          pdf.setFillColor(240, 240, 240);
          pdf.rect(x, y, width, height, 'F');
          pdf.setFont(undefined, 'bold');
          pdf.setFontSize(10);
        } else {
          pdf.setFont(undefined, 'normal');
          pdf.setFontSize(9);
        }
        drawTableBorder(x, y, width, height);

        // Center text vertically and add padding
        const lines = pdf.splitTextToSize(text, width - 4);
        const textHeight = lines.length * 3;
        const textY = y + (height - textHeight) / 2 + 3;
        pdf.text(lines, x + 2, textY);
      };

      // Add clickable link
      const addLink = (text: string, url: string, x: number, y: number, width: number, height: number) => {
        pdf.setTextColor(0, 0, 255);
        pdf.setFont(undefined, 'normal');
        pdf.setFontSize(9);

        // Ensure text is a string and truncate if too long
        const displayText = String(text).substring(0, 15) + (text.length > 15 ? '...' : '');
        const textY = y + height / 2 + 2;
        pdf.textWithLink(displayText, x + 2, textY, {
          url: url
        });
        pdf.setTextColor(0, 0, 0); // Reset color
      };

      // Title and Header
      pdf.setFontSize(18);
      pdf.setFont(undefined, 'bold');
      pdf.text('Social Media Account Snapshots Report', pageWidth / 2, yPosition, {
        align: 'center'
      });
      yPosition += 12;
      pdf.setFontSize(10);
      pdf.setFont(undefined, 'normal');
      pdf.text(`Generated on: ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}`, pageWidth / 2, yPosition, {
        align: 'center'
      });
      yPosition += 15;

      // Summary Section
      pdf.setFontSize(12);
      pdf.setFont(undefined, 'bold');
      pdf.text('Executive Summary', margin, yPosition);
      yPosition += 8;
      const totalFollowers = currentStats?.totalFollowers || 0;
      const totalViews = currentStats?.totalViews || 0;
      const totalPosts = currentStats?.totalPosts || 0;

      // Summary table - use filtered accounts for export
      const summaryData = [['Metric', 'Value'], ['Total Accounts', accountsToExport.length.toString()], ['Total Followers/Subscribers', totalFollowers.toLocaleString()], ['Total Views', totalViews.toLocaleString()], ['Total Posts/Videos', totalPosts.toLocaleString()], ['Instagram Accounts', accountsToExport.filter((a) => a.platform === 'instagram').length.toString()], ['YouTube Accounts', accountsToExport.filter((a) => a.platform === 'youtube').length.toString()], ['TikTok Accounts', accountsToExport.filter((a) => a.platform === 'tiktok').length.toString()]];
      const summaryColWidths = [80, 80];
      const summaryRowHeight = 8;
      summaryData.forEach((row, index) => {
        let xPos = margin;
        row.forEach((cell, cellIndex) => {
          addTableCell(cell, xPos, yPosition, summaryColWidths[cellIndex], summaryRowHeight, index === 0);
          xPos += summaryColWidths[cellIndex];
        });
        yPosition += summaryRowHeight;
      });
      yPosition += 15;

      // Main Accounts Table
      pdf.setFontSize(12);
      pdf.setFont(undefined, 'bold');
      pdf.text('Account Details', margin, yPosition);
      yPosition += 8;

      // Table headers
      const headers = ['Platform', 'Username', 'Followers/Subs', 'Total Views', 'Posts/Videos', 'Avg Likes', 'Eng Rate %', 'Profile Link'];
      const colWidths = [18, 25, 22, 20, 18, 20, 14, 25];
      const rowHeight = 12;

      // Header row
      let xPos = margin;
      headers.forEach((header, index) => {
        addTableCell(header, xPos, yPosition, colWidths[index], rowHeight, true);
        xPos += colWidths[index];
      });
      yPosition += rowHeight;

      // Data rows - iterate over filtered accounts
      accountsToExport.forEach((account, index) => {
        // Check if we need a new page
        if (yPosition + rowHeight > pageHeight - margin) {
          pdf.addPage();
          yPosition = margin;

          // Re-add headers on new page
          xPos = margin;
          headers.forEach((header, headerIndex) => {
            addTableCell(header, xPos, yPosition, colWidths[headerIndex], rowHeight, true);
            xPos += colWidths[headerIndex];
          });
          yPosition += rowHeight;
        }
        xPos = margin;
        const platform = account.platform || 'Unknown';
        const username = account.username || 'N/A';
        const isTempStatsExport = (account as { status_text?: string }).status_text === 'temp';
        let followers = 'N/A';
        let totalViews = 'N/A';
        let posts = 'N/A';
        let avgLikes = 'N/A';
        let engagementRate = 'N/A';
        let profileUrl = '';
        if (account.platform === 'instagram' && account.instagramData) {
          const data = account.instagramData;
          followers = (data.followers_count || 0).toLocaleString();
          totalViews = isTempStatsExport ? '—' : (data.total_views || 0).toLocaleString();
          posts = (data.total_posts || 0).toLocaleString();
          avgLikes = isTempStatsExport ? '—' : (data.avg_likes || 0).toLocaleString();
          engagementRate = isTempStatsExport ? '—' : (data.engagement_rate || 0).toFixed(1);
          profileUrl = `https://instagram.com/${username}`;
        } else if (account.platform === 'youtube' && account.youtubeData) {
          const data = account.youtubeData;
          followers = (data.subscriber_count || 0).toLocaleString();
          totalViews = isTempStatsExport ? '—' : (Number(data.total_views) || 0).toLocaleString();
          posts = (data.total_posts || 0).toLocaleString();
          avgLikes = isTempStatsExport ? '—' : (Number(data.avg_likes) || 0).toLocaleString();
          engagementRate = isTempStatsExport ? '—' : (Number(data.engagement_rate) || 0).toFixed(1);
          profileUrl = `https://youtube.com/@${username}`;
        } else if (account.platform === 'tiktok' && account.tiktokData) {
          const data = account.tiktokData;
          followers = (data.follower_count || 0).toLocaleString();
          totalViews = isTempStatsExport ? '—' : (Number(data.total_views) || 0).toLocaleString();
          posts = (data.total_posts || 0).toLocaleString();
          avgLikes = isTempStatsExport ? '—' : (Number(data.total_likes) || 0).toLocaleString();
          engagementRate = isTempStatsExport ? '—' : 'N/A';
          profileUrl = `https://tiktok.com/@${username}`;
        }

        // Add cells
        addTableCell(platform.toUpperCase(), xPos, yPosition, colWidths[0], rowHeight);
        xPos += colWidths[0];
        addTableCell(username, xPos, yPosition, colWidths[1], rowHeight);
        xPos += colWidths[1];
        addTableCell(followers, xPos, yPosition, colWidths[2], rowHeight);
        xPos += colWidths[2];
        addTableCell(totalViews, xPos, yPosition, colWidths[3], rowHeight);
        xPos += colWidths[3];
        addTableCell(posts, xPos, yPosition, colWidths[4], rowHeight);
        xPos += colWidths[4];
        addTableCell(avgLikes, xPos, yPosition, colWidths[5], rowHeight);
        xPos += colWidths[5];
        addTableCell(engagementRate, xPos, yPosition, colWidths[6], rowHeight);
        xPos += colWidths[6];

        // Add profile link
        drawTableBorder(xPos, yPosition, colWidths[7], rowHeight);
        if (profileUrl) {
          addLink('View Profile', profileUrl, xPos, yPosition, colWidths[7], rowHeight);
        } else {
          addTableCell('N/A', xPos, yPosition, colWidths[7], rowHeight);
        }
        yPosition += rowHeight;
      });

      // Footer
      yPosition += 15;
      if (yPosition > pageHeight - 30) {
        pdf.addPage();
        yPosition = margin;
      }
      pdf.setFontSize(8);
      pdf.setFont(undefined, 'italic');
      pdf.text('This report contains live data from your connected social media accounts.', margin, yPosition);
      yPosition += 5;
      pdf.text('Click on "View Profile" links to visit the accounts directly.', margin, yPosition);

      // Add page numbers
      const pageCount = pdf.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        pdf.setPage(i);
        pdf.setFontSize(8);
        pdf.text(`Page ${i} of ${pageCount}`, pageWidth - margin, pageHeight - 10, {
          align: 'right'
        });
      }
      pdf.save(`social-media-snapshot-${new Date().toISOString().split('T')[0]}.pdf`);
      toast({
        title: "PDF exported successfully",
        description: "Your account snapshots have been downloaded as a clean tabulated report.",
        variant: "default"
      });
    } catch (error) {
      console.error('Error generating PDF:', error);
      toast({
        title: "Export failed",
        description: "Failed to generate PDF. Please try again.",
        variant: "destructive"
      });
    }
  };
  const maxAccounts = subscriptionLimits?.maxAccounts || 1;
  const statsLoading = currentStatsLoading || previousStatsLoading;
  return <TooltipProvider>
        <div className="min-h-screen flex w-full bg-background relative">
          <FloatingDecorations />
          <AppSidebar />
          <SidebarInset>
            <PageHeader title="Influencer Hub" description="Vet and monitor influencer performance" icon={BarChart3} actions={<>
                  {/* Export PDF Button */}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button variant="ghost" size="icon" onClick={handleExportToPDF} className="relative border-2 border-foreground w-8 h-8 shadow-brutal-sm hover:-translate-y-0.5">
                        <Download className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>Export accounts snapshot to PDF</p>
                    </TooltipContent>
                  </Tooltip>

                  {/* Full Refresh Button */}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>Refresh all accounts</p>
                    </TooltipContent>
                  </Tooltip>

                  {/* Notification Badges */}
                  {!whitelabel.features.hideDashboardActions && <>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>Send feedback or feature requests</p>
                        </TooltipContent>
                      </Tooltip>
                      
                      <Tooltip>
                        <TooltipTrigger asChild>
                          





                        </TooltipTrigger>
                        <TooltipContent>
                          <p>View important platform updates</p>
                        </TooltipContent>
                      </Tooltip>

                    </>}

                  {/* Account Counter */}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="border-2 border-foreground px-3 py-2 cursor-help bg-card shadow-brutal-sm">
                        <div className="text-sm font-bold">
                          <span className="text-primary">{sortedFilteredAccounts.length || 0}</span>
                          <span className="mx-1">/</span>
                          <span>{maxAccounts} accounts</span>
                        </div>
                      </div>
                    </TooltipTrigger>
                    <TooltipContent>
                      <div className="text-center">
                        <p className="font-medium">Account Usage</p>
                        <p className="text-sm text-muted-foreground">
                          {filteredAccounts.length || 0} of {maxAccounts} accounts used
                        </p>
                        {subscriptionLimits?.hasActiveSubscription ? <p className="text-xs text-primary mt-1 font-bold">Active subscription</p> : <p className="text-xs text-muted-foreground mt-1 font-bold">Free plan</p>}
                      </div>
                    </TooltipContent>
                  </Tooltip>
                </>} />

            {/* Banner notifications */}
            <div className="px-4 pb-4">
              <BannerDisplay />
            </div>

            {/* Main Content */}
            <div className="flex-1 p-4 sm:p-6 overflow-hidden relative z-10">
              {/* Stats Section with Date Selection */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6">
                <div>
                  <h2 className="text-xl font-bold mb-1">
                    Performance Overview
                  </h2>
                  <p className="text-muted-foreground text-sm">
                    {selectedTagIds.length > 0
                      ? `Stats filtered by ${selectedTagIds.length} tag(s) — see tag filter below`
                      : 'Your stats for the selected period'
                    }
                  </p>
                </div>
                
                <div className="mt-4 sm:mt-0">
                  <Select value={selectedDateRange} onValueChange={setSelectedDateRange}>
                    <SelectTrigger className="border-2 border-foreground px-3 py-2 text-sm w-[140px] shadow-brutal-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Last Day">Last Day</SelectItem>
                      <SelectItem value="Last Week">Last Week</SelectItem>
                      <SelectItem value="Last Month">Last Month</SelectItem>
                      <SelectItem value="Last 3 Months">Last 3 Months</SelectItem>
                      <SelectItem value="All Time">All Time</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>


              {/* Stats Cards */}
              <StatsCards stats={currentStats} previousStats={previousStats} isLoading={statsLoading} hideChanges={selectedDateRange === 'All Time'} accountsWithData={effectiveAccountsWithData} />

              {/* Your Accounts Section */}
              <div className="mt-8 flex flex-col h-[calc(100vh-350px)] sm:h-[calc(100vh-300px)]">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-4 gap-4">
                  <div className="flex items-center gap-3">
                    <h2 className="text-xl font-bold">
                      🎯 Your Accounts
                      {selectedTagIds.length > 0 && effectiveAccountsWithData
                        ? ` (${sortedFilteredAccounts.length} of ${effectiveAccountsWithData.length} filtered)`
                        : ` (${sortedFilteredAccounts.length})`
                      }
                    </h2>
                    <div className="flex border-2 border-foreground">
                      <button
                    onClick={() => setViewMode('grid')}
                    className={`p-1.5 transition-colors ${viewMode === 'grid' ? 'bg-foreground text-background' : 'bg-card text-muted-foreground hover:text-foreground'}`}>

                        <LayoutGrid className="w-4 h-4" />
                      </button>
                      <button
                    onClick={() => setViewMode('list')}
                    className={`p-1.5 border-l-2 border-foreground transition-colors ${viewMode === 'list' ? 'bg-foreground text-background' : 'bg-card text-muted-foreground hover:text-foreground'}`}>

                        <List className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  {!whitelabel.features.hideAddAccount && <Dialog open={isAddAccountOpen} onOpenChange={setIsAddAccountOpen}>
                      <DialogTrigger asChild>
                        <Button className="w-full sm:w-auto px-4 py-2">
                          Add Account
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-md mx-4">
                        <DialogHeader>
                          <DialogTitle>Add New Account</DialogTitle>
                        </DialogHeader>
                        <AddAccountForm onSuccess={handleAccountAdded} />
                      </DialogContent>
                    </Dialog>}
                </div>

                {/* Search and Tag Filter */}
                <div className="mb-4 space-y-4">
                  <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                    <Input
                      placeholder="Search accounts..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="max-w-full sm:max-w-md"
                    />
                    {selectedTagIds.length > 0 && (
                      <span className="text-sm text-muted-foreground">
                        Tags filter stats & accounts
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <TagFilter selectedTagIds={selectedTagIds} onTagsChange={setSelectedTagIds} />

                    {!whitelabel.features.hideDashboardActions && (
                      <Dialog open={isTagManagerOpen} onOpenChange={setIsTagManagerOpen}>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <DialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="border-2 border-foreground w-8 h-8 shrink-0"
                              >
                                <Tag className="h-4 w-4" />
                              </Button>
                            </DialogTrigger>
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>Manage account tags</p>
                          </TooltipContent>
                        </Tooltip>
                        <DialogContent className="max-w-2xl">
                          <DialogHeader>
                            <DialogTitle>Tag Management</DialogTitle>
                          </DialogHeader>
                          <TagManager onTagsChange={() => refetchAccounts()} />
                        </DialogContent>
                      </Dialog>
                    )}
                  </div>
                </div>

                {/* Scrollable Accounts List with border and overflow fix */}
                <div className="flex-1 min-h-0 border-2 border-foreground p-2 sm:p-4 overflow-visible shadow-brutal">
                  <ScrollArea className="h-full w-full">
                    <div className="pr-2 sm:pr-4 overflow-visible">
                      <AccountsList accounts={sortedFilteredAccounts} isLoading={accountsLoading} onRefetch={refetchAccounts} selectedDateRange={selectedDateRange} selectedTagIds={selectedTagIds} viewMode={viewMode} />
                    </div>
                  </ScrollArea>
                </div>
              </div>
            </div>
          </SidebarInset>
          
          {/* Important Info Dialog */}
          <ImportantInfoDialog open={importantInfoOpen} onOpenChange={setImportantInfoOpen} />
        </div>
      </TooltipProvider>;
};
export default Dashboard;