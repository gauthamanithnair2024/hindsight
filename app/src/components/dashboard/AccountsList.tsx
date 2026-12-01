
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Instagram, Trash2, Users, Image, Eye, ExternalLink, MoreVertical, Tag, TrendingUp, TrendingDown, Youtube, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { logAccountAction, checkForAbuse, flagUserForAbuse } from '@/utils/accountHistoryUtils';
import { AccountTagAssigner } from './AccountTagAssigner';
import { useWhitelabel } from '@/hooks/useWhitelabel';
import { AccountCardSkeleton } from '@/components/ui/loading';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { useState, useEffect } from 'react';

export interface InstagramData {
  id: string;
  username: string | null;
  full_name: string | null;
  biography: string | null;
  followers_count: number | null;
  following_count: number | null;
  total_posts: number | null;
  total_views: number | null;
  profile_picture_url: string | null;
  is_verified: boolean | null;
  link_in_bio: string | null;
  created_at: string;
}

interface AccountTag {
  id: string;
  tag_id: string;
  tags: {
    id: string;
    name: string;
    color: string;
  };
}

interface YouTubeData {
  id: string;
  username: string | null;
  full_name: string | null;
  biography: string | null;
  subscriber_count: number | null;
  total_posts: number | null;
  total_views: number | null;
  total_likes: number | null;
  total_comments: number | null;
  profile_picture_url: string | null;
  created_at: string;
}

interface TikTokData {
  id: string;
  username: string | null;
  nickname: string | null;
  signature: string | null;
  follower_count: number | null;
  total_posts: number | null;
  total_views: number | null;
  total_likes: number | null;
  total_comments: number | null;
  profile_picture_url: string | null;
  avatar_larger: string | null;
  created_at: string;
}

export interface Account {
  id: string;
  username: string;
  platform: string;
  status: string;
  created_at: string;
  platform_user_id: string | null;
  status_text?: string | null;
  instagramData: InstagramData | null;
  youtubeData?: YouTubeData | null;
  tiktokData?: TikTokData | null;
  account_tags?: AccountTag[];
  FAILED?: boolean;
  /** When set (OAuth-linked connections), card opens this URL instead of /account/:id */
  externalProfileUrl?: string | null;
  /** Workspace id — used for /connected-account/:id detail + analytics */
  zernioProfileId?: string;
}

export type AccountsListConnectionMode = 'tracked' | 'zernio';

interface AccountsListProps {
  accounts: Account[];
  isLoading: boolean;
  onRefetch: () => void;
  selectedDateRange: string;
  selectedTagIds?: string[];
  viewMode?: 'grid' | 'list';
  /** OAuth-linked mode: open external profile, hide tags/delete/historical deltas */
  connectionMode?: AccountsListConnectionMode;
  /** Selected client tag id — included in connected-account URLs for verification */
  zernioClientTagId?: string | null;
}

export const AccountsList = ({ 
  accounts, 
  isLoading, 
  onRefetch, 
  selectedDateRange,
  selectedTagIds = [],
  viewMode = 'grid',
  connectionMode = 'tracked',
  zernioClientTagId = null,
}: AccountsListProps) => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { features } = useWhitelabel();
  const isZernio = connectionMode === 'zernio';

  const goToAccount = (account: Account) => {
    if (isZernio && account.zernioProfileId) {
      const qs = new URLSearchParams({ workspaceId: account.zernioProfileId });
      if (zernioClientTagId) qs.set("clientTagId", zernioClientTagId);
      navigate(`/connected-account/${encodeURIComponent(account.id)}?${qs.toString()}`);
      return;
    }
    navigate(`/account/${account.id}`);
  };
  const [accountToDelete, setAccountToDelete] = useState<{ id: string; username: string } | null>(null);
  const [showIndexingModal, setShowIndexingModal] = useState(false);
  const [processedFailedAccounts, setProcessedFailedAccounts] = useState<Set<string>>(new Set());
  const [tagAssignerState, setTagAssignerState] = useState<{
    isOpen: boolean;
    accountId: string;
    accountUsername: string;
  }>({
    isOpen: false,
    accountId: '',
    accountUsername: ''
  });

  // Fetch account tags for all accounts
  const { data: accountTagsData } = useQuery({
    queryKey: ['account-tags-all', accounts.map(a => a.id)],
    queryFn: async () => {
      if (accounts.length === 0) return {};
      
      const { data, error } = await supabase
        .from('account_tags')
        .select('account_id, tag_id, tags(id, name, color)')
        .in('account_id', accounts.map(a => a.id));
      
      if (error) throw error;
      
      const grouped = data.reduce((acc: Record<string, AccountTag[]>, item: any) => {
        if (!acc[item.account_id]) {
          acc[item.account_id] = [];
        }
        acc[item.account_id].push({
          id: item.id,
          tag_id: item.tag_id,
          tags: item.tags
        });
        return acc;
      }, {});
      
      return grouped;
    },
    enabled: accounts.length > 0 && !isZernio,
  });

  // Check for failed accounts and auto-delete them
  useEffect(() => {
    if (isZernio) return;
    const checkFailedAccounts = async () => {
      const failedAccounts = accounts.filter(account => 
        account.FAILED === true && !processedFailedAccounts.has(account.id)
      );
      
      if (failedAccounts.length === 0) return;
      
      const newProcessedSet = new Set(processedFailedAccounts);
      failedAccounts.forEach(account => newProcessedSet.add(account.id));
      setProcessedFailedAccounts(newProcessedSet);
      
      for (const account of failedAccounts) {
        toast({
          title: "Account Processing Failed",
          description: `Failed to process ${account.username}. Removing from your accounts.`,
          variant: "destructive",
        });
        
        try {
          await supabase
            .from('social_accounts')
            .delete()
            .eq('id', account.id);
            
          await supabase.functions.invoke('log-to-sheet', {
            body: {
              text: `Auto-deleted failed account: ${account.username}`,
              additionalData: {
                accountId: account.id,
                username: account.username,
                userId: user?.id,
                reason: 'FAILED flag set to true'
              }
            }
          });
        } catch (error) {
          console.error('Error deleting failed account:', error);
        }
      }
      
      onRefetch();
    };
    
    if (accounts.length > 0) {
      checkFailedAccounts();
    }
  }, [accounts, processedFailedAccounts, onRefetch, user?.id, isZernio]);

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

    return { startDate, endDate, previousPeriodStart, previousPeriodEnd };
  };

  // Fetch previous period data for all accounts
  const { data: previousPeriodData } = useQuery({
    queryKey: ['previous-period-data', accounts.map(a => a.platform_user_id), selectedDateRange],
    queryFn: async () => {
      if (accounts.length === 0) return {};
      
      const { previousPeriodStart, previousPeriodEnd } = getDateRange(selectedDateRange);
      const instagramAccounts = accounts.filter(acc => acc.platform === 'instagram' && acc.platform_user_id);
      const youtubeAccounts = accounts.filter(acc => acc.platform === 'youtube' && acc.platform_user_id);
      const tiktokAccounts = accounts.filter(acc => acc.platform === 'tiktok' && acc.platform_user_id);
      
      let combinedResults: Record<string, any> = {};

      if (instagramAccounts.length > 0) {
        const { data: igData, error: igError } = await supabase
          .from('instagram_account_data')
          .select('platform_user_id, followers_count, total_views, total_posts, created_at, updated_at')
          .in('platform_user_id', instagramAccounts.map(acc => acc.platform_user_id))
          .lte('updated_at', previousPeriodEnd)
          .order('updated_at', { ascending: false });
        
        if (!igError) {
          const igLatestEntries = igData?.reduce((acc, curr) => {
            if (!acc[curr.platform_user_id] || 
                new Date(curr.updated_at) > new Date(acc[curr.platform_user_id].updated_at)) {
              acc[curr.platform_user_id] = curr;
            }
            return acc;
          }, {} as Record<string, any>) || {};
          combinedResults = { ...combinedResults, ...igLatestEntries };
        }
      }

      if (youtubeAccounts.length > 0) {
        const { data: ytData, error: ytError } = await supabase
          .from('youtube_account_data')
          .select('platform_user_id, subscriber_count, total_views, total_posts, created_at, updated_at')
          .in('platform_user_id', youtubeAccounts.map(acc => acc.platform_user_id))
          .lte('updated_at', previousPeriodEnd)
          .order('updated_at', { ascending: false });
        
        if (!ytError) {
          const ytLatestEntries = ytData?.reduce((acc, curr) => {
            if (!acc[curr.platform_user_id] || 
                new Date(curr.updated_at) > new Date(acc[curr.platform_user_id].updated_at)) {
              acc[curr.platform_user_id] = {
                platform_user_id: curr.platform_user_id,
                followers_count: curr.subscriber_count,
                total_views: curr.total_views,
                total_posts: curr.total_posts,
                created_at: curr.created_at,
                updated_at: curr.updated_at
              };
            }
            return acc;
          }, {} as Record<string, any>) || {};
          combinedResults = { ...combinedResults, ...ytLatestEntries };
        }
      }

      if (tiktokAccounts.length > 0) {
        const { data: ttData, error: ttError } = await supabase
          .from('tiktok_account_data')
          .select('platform_user_id, follower_count, total_views, total_posts, created_at, updated_at')
          .in('platform_user_id', tiktokAccounts.map(acc => acc.platform_user_id))
          .lte('updated_at', previousPeriodEnd)
          .order('updated_at', { ascending: false });
        
        if (!ttError) {
          const ttLatestEntries = ttData?.reduce((acc, curr) => {
            if (!acc[curr.platform_user_id] || 
                new Date(curr.updated_at) > new Date(acc[curr.platform_user_id].updated_at)) {
              acc[curr.platform_user_id] = {
                platform_user_id: curr.platform_user_id,
                followers_count: curr.follower_count,
                total_views: curr.total_views,
                total_posts: curr.total_posts,
                created_at: curr.created_at,
                updated_at: curr.updated_at
              };
            }
            return acc;
          }, {} as Record<string, any>) || {};
          combinedResults = { ...combinedResults, ...ttLatestEntries };
        }
      }

      return combinedResults;
    },
    enabled: accounts.length > 0 && !isZernio,
  });

  const calculateChange = (current: number | null, previous: number | null) => {
    if (!current || !previous) return 0;
    return current - previous;
  };

  const formatChange = (change: number) => {
    if (Math.abs(change) >= 1000000) return (change / 1000000).toFixed(1) + 'M';
    if (Math.abs(change) >= 1000) return (change / 1000).toFixed(1) + 'K';
    return change.toString();
  };

  const filteredAccounts = accounts.filter(account => {
    if (selectedTagIds.length === 0) return true;
    const accountTags = accountTagsData?.[account.id] || [];
    const accountTagIds = accountTags.map(at => at.tag_id);
    return selectedTagIds.some(tagId => accountTagIds.includes(tagId));
  });

  const formatNumber = (num: number | null) => {
    if (!num) return '0';
    if (num >= 1000000000) return (num / 1000000000).toFixed(1) + 'B';
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
  };

  const handleDeleteAccount = async (accountId: string, username: string) => {
    try {
      const { data: accountData, error: fetchError } = await supabase
        .from('social_accounts')
        .select('platform_user_id, platform')
        .eq('id', accountId)
        .single();

      if (fetchError) throw fetchError;

      const { error } = await supabase
        .from('social_accounts')
        .delete()
        .eq('id', accountId);

      if (error) throw error;

      await logAccountAction({ username, platform: accountData?.platform || 'instagram', action: 'delete' });
      const isNowAbuser = await checkForAbuse();
      if (isNowAbuser) { await flagUserForAbuse(); }

      toast({ title: 'Account removed', description: `@${username} has been removed from tracking.` });
      onRefetch();
      setAccountToDelete(null);
    } catch (error) {
      console.error('Error deleting account:', error);
      toast({ title: 'Error removing account', description: 'Please try again.', variant: 'destructive' });
    }
  };

  const openTagAssigner = (accountId: string, accountUsername: string) => {
    setTagAssignerState({ isOpen: true, accountId, accountUsername });
  };

  const closeTagAssigner = () => {
    setTagAssignerState({ isOpen: false, accountId: '', accountUsername: '' });
  };

  if (isLoading) {
    return <AccountCardSkeleton count={8} />
  }

  if (filteredAccounts.length === 0) {
    return (
      <Card>
        <CardContent className="p-12 text-center">
          <div className="mb-6">
            <Instagram className="h-12 w-12 text-muted-foreground mx-auto" />
          </div>
          <h3 className="text-xl font-bold text-foreground mb-2">
            {selectedTagIds.length > 0 ? 'No accounts found with selected tags' : 'No accounts found'}
          </h3>
          <p className="text-muted-foreground mb-6">
            {selectedTagIds.length > 0 
              ? 'Try selecting different tags or clear the tag filters to see all accounts.'
              : isZernio
                ? 'Use Connect account to link a profile via social login, then refresh.'
                : 'Connect your first account to start tracking performance metrics'
            }
          </p>
        </CardContent>
      </Card>
    );
  }

  const renderListView = () => {
    const listGrid = isZernio
      ? "grid-cols-[2fr_1fr_1fr_1fr_auto]"
      : "grid-cols-[2fr_1fr_1fr_1fr_1fr_auto]";
    return (
      <div className="border-2 border-foreground bg-card">
        {/* Table Header */}
        <div
          className={`grid ${listGrid} gap-2 px-4 py-3 border-b-2 border-foreground bg-muted font-bold text-xs text-muted-foreground uppercase tracking-wider`}
        >
          <div>Account</div>
          <div className="text-right">Followers</div>
          <div className="text-right">Posts</div>
          {!isZernio && <div className="text-right">Views</div>}
          <div>Tags</div>
          <div className="w-8"></div>
        </div>
        {/* Table Rows */}
        {filteredAccounts.map((account) => {
          const igData = account.instagramData;
          const ytData = account.youtubeData;
          const ttData = account.tiktokData;
          const isInitializing = isZernio ? false : !account.platform_user_id;
          const accountTags = accountTagsData?.[account.id] || [];
          const platformData = account.platform === 'youtube' ? ytData : 
                              account.platform === 'tiktok' ? ttData : igData;

          const followerCount = account.platform === 'youtube' ? ytData?.subscriber_count : 
                               account.platform === 'tiktok' ? ttData?.follower_count : igData?.followers_count;
          const postCount = account.platform === 'youtube' ? ytData?.total_posts : 
                           account.platform === 'tiktok' ? ttData?.total_posts : igData?.total_posts;
          const isTempStats = isZernio ? false : account.status_text === 'temp';
          const viewCount = account.platform === 'youtube' ? ytData?.total_views : 
                           account.platform === 'tiktok' ? ttData?.total_views : igData?.total_views;
          const previousData = previousPeriodData?.[account.platform_user_id ?? ''];
          const followerChange = calculateChange(followerCount, previousData?.followers_count);

          const canOpenDetail = isZernio ? !!account.zernioProfileId : !isInitializing && !isTempStats;
          const listRow = (
            <div
              key={account.id}
              className={`grid ${listGrid} gap-2 px-4 py-3 border-b-2 border-foreground last:border-b-0 transition-colors group ${
                isInitializing ? 'animate-pulse' : isTempStats ? 'hover:bg-muted/30 cursor-not-allowed opacity-90' : 'hover:bg-muted/50 cursor-pointer'
              }`}
              onClick={() => {
                if (isTempStats) setShowIndexingModal(true);
                else if (canOpenDetail) goToAccount(account);
              }}
            >
              {/* Account Info */}
              <div className="flex items-center gap-3 min-w-0">
                <div className="relative flex-shrink-0">
                  {(platformData?.profile_picture_url || (account.platform === 'tiktok' && ttData?.avatar_larger)) ? (
                    <img 
                      src={account.platform === 'tiktok' ? ttData?.avatar_larger : platformData?.profile_picture_url} 
                      alt={`@${account.username}`}
                      className="w-8 h-8 rounded-full object-cover border-2 border-foreground"
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  ) : (
                    <div className="w-8 h-8 border-2 border-foreground flex items-center justify-center bg-muted">
                      {account.platform === 'youtube' ? (
                        <Youtube className="w-4 h-4 text-foreground" />
                      ) : account.platform === 'tiktok' ? (
                        <svg className="w-4 h-4 text-foreground" fill="currentColor" viewBox="0 0 448 512">
                          <path d="M448,209.91a210.06,210.06,0,0,1-122.77-39.25V349.38A162.55,162.55,0,1,1,185,188.31V278.2a74.62,74.62,0,1,0,52.23,71.18V0l88,0a121.18,121.18,0,0,0,1.86,22.17h0A122.18,122.18,0,0,0,381,102.39a121.43,121.43,0,0,0,67,20.14Z"/>
                        </svg>
                      ) : (
                        <Instagram className="w-4 h-4 text-foreground" />
                      )}
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-foreground truncate">@{account.username}</span>
                    <Badge variant="outline" className="text-xs px-1.5 py-0 border-foreground capitalize flex-shrink-0">
                      {account.platform}
                    </Badge>
                  </div>
                  {isZernio && igData?.full_name && (
                    <p className="text-xs text-muted-foreground truncate mt-0.5 font-medium">{igData.full_name}</p>
                  )}
                  {isInitializing && (
                    <p className="text-primary text-xs font-bold animate-pulse">Analyzing...</p>
                  )}
                </div>
              </div>

              {/* Followers */}
              <div className="flex items-center justify-end gap-1">
                <span className="font-bold text-sm">
                  {isZernio
                    ? followerCount != null
                      ? formatNumber(followerCount)
                      : "—"
                    : formatNumber(followerCount)}
                </span>
                {!isTempStats && previousData && followerChange !== 0 && (
                  <span className={`text-xs font-bold ${followerChange > 0 ? 'text-green-600' : 'text-destructive'}`}>
                    {followerChange > 0 ? '+' : ''}{formatChange(followerChange)}
                  </span>
                )}
              </div>

              {/* Posts */}
              <div className="flex items-center justify-end">
                {isTempStats ? (
                  <span className="inline-flex items-center justify-end text-primary">
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                  </span>
                ) : (
                  <span className="font-bold text-sm">
                    {isZernio
                      ? postCount != null
                        ? formatNumber(postCount)
                        : "—"
                      : formatNumber(postCount)}
                  </span>
                )}
              </div>

              {/* Views (dashboard only; OAuth account list may omit views) */}
              {!isZernio && (
              <div className="flex items-center justify-end">
                {isTempStats ? (
                  <span className="inline-flex items-center justify-end text-primary">
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                  </span>
                ) : (
                  <span className="font-bold text-sm text-muted-foreground">
                    {formatNumber(viewCount)}
                  </span>
                )}
              </div>
              )}

              {/* Tags */}
              <div className="flex items-center gap-1 overflow-hidden">
                {isZernio ? (
                  <span className="text-xs text-muted-foreground">—</span>
                ) : (
                  <>
                    {accountTags.slice(0, 2).map((accountTag) => (
                      <Badge
                        key={`${account.id}-${accountTag.tag_id}`}
                        variant="secondary"
                        className="text-xs px-1.5 py-0 border-2 border-foreground flex-shrink-0"
                        style={{ backgroundColor: `${accountTag.tags.color}20`, color: accountTag.tags.color }}
                      >
                        {accountTag.tags.name}
                      </Badge>
                    ))}
                    {accountTags.length > 2 && (
                      <Badge variant="secondary" className="text-xs px-1.5 py-0 opacity-60 border-2 border-foreground flex-shrink-0">
                        +{accountTags.length - 2}
                      </Badge>
                    )}
                  </>
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center">
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => e.stopPropagation()}
                        className="text-muted-foreground hover:text-foreground p-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-all"
                      >
                        <MoreVertical className="w-3 h-3" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      {isZernio && account.zernioProfileId && (
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.stopPropagation();
                            goToAccount(account);
                          }}
                        >
                          <Eye className="w-4 h-4 mr-2" />
                          Detailed stats
                        </DropdownMenuItem>
                      )}
                      {isZernio && account.externalProfileUrl && (
                        <DropdownMenuItem
                          onClick={(e) => {
                            e.stopPropagation();
                            window.open(account.externalProfileUrl!, '_blank', 'noopener,noreferrer');
                          }}
                        >
                          <ExternalLink className="w-4 h-4 mr-2" />
                          Open profile
                        </DropdownMenuItem>
                      )}
                      {!isZernio && !isInitializing && (
                        <DropdownMenuItem onClick={(e) => { e.stopPropagation(); openTagAssigner(account.id, account.username); }}>
                          <Tag className="w-4 h-4 mr-2" />
                          Manage Tags
                        </DropdownMenuItem>
                      )}
                      {!isZernio && !features.disableAccountDeletion && (
                        <DropdownMenuItem 
                          onClick={(e) => { e.stopPropagation(); setAccountToDelete({ id: account.id, username: account.username }); }}
                          className="text-destructive focus:text-destructive"
                        >
                          <Trash2 className="w-4 h-4 mr-2" />
                          Remove Account
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
              </div>
            </div>
          );
          return isTempStats ? (
            <Tooltip key={account.id}>
              <TooltipTrigger asChild>{listRow}</TooltipTrigger>
              <TooltipContent side="top">Processing…</TooltipContent>
            </Tooltip>
          ) : listRow;
        })}
      </div>
    );
  };

  return (
    <>
      {viewMode === 'list' ? renderListView() : (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 p-2">
        {filteredAccounts.map((account) => {
          const igData = account.instagramData;
          const ytData = account.youtubeData;
          const ttData = account.tiktokData;
          const isInitializing = isZernio ? false : !account.platform_user_id;
          const isTempStatsCard = isZernio ? false : account.status_text === 'temp';
          const canOpenDetailCard = isZernio
            ? !!account.zernioProfileId
            : !isInitializing && !isTempStatsCard;
          const accountTags = accountTagsData?.[account.id] || [];
          const platformData = account.platform === 'youtube' ? ytData : 
                              account.platform === 'tiktok' ? ttData : igData;
          
          const accountCard = (
            <Card 
              key={account.id} 
              className={`transition-all duration-300 group overflow-hidden ${
                isInitializing ? 'animate-pulse' : isTempStatsCard ? 'hover:shadow-md cursor-not-allowed opacity-90' : 'hover:-translate-y-1 hover:shadow-brutal-lg cursor-pointer'
              }`}
              onClick={() => {
                if (isTempStatsCard) setShowIndexingModal(true);
                else if (canOpenDetailCard) goToAccount(account);
              }}
            >
              <CardContent className="p-4">
                {/* Header with profile info and dropdown */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                     <div className="relative flex-shrink-0">
                       {(platformData?.profile_picture_url || (account.platform === 'tiktok' && ttData?.avatar_larger)) ? (
                         <div className="relative">
                           <img 
                             src={account.platform === 'tiktok' ? ttData?.avatar_larger : platformData?.profile_picture_url} 
                             alt={`@${account.username}`}
                             className="w-10 h-10 rounded-full object-cover border-2 border-foreground"
                             onError={(e) => {
                               e.currentTarget.style.display = 'none';
                             }}
                           />
                           {account.platform === 'instagram' && igData?.is_verified && (
                             <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-primary rounded-full flex items-center justify-center border border-card">
                               <span className="text-primary-foreground text-xs">✓</span>
                             </div>
                           )}
                         </div>
                       ) : (
                         <div className="w-10 h-10 border-2 border-foreground flex items-center justify-center bg-muted">
                           {account.platform === 'youtube' ? (
                             <Youtube className="w-5 h-5 text-foreground" />
                            ) : account.platform === 'tiktok' ? (
                              <svg className="w-5 h-5 text-foreground" fill="currentColor" viewBox="0 0 448 512">
                                <path d="M448,209.91a210.06,210.06,0,0,1-122.77-39.25V349.38A162.55,162.55,0,1,1,185,188.31V278.2a74.62,74.62,0,1,0,52.23,71.18V0l88,0a121.18,121.18,0,0,0,1.86,22.17h0A122.18,122.18,0,0,0,381,102.39a121.43,121.43,0,0,0,67,20.14Z"/>
                              </svg>
                            ) : (
                             <Instagram className="w-5 h-5 text-foreground" />
                           )}
                         </div>
                       )}
                     </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-foreground font-bold truncate text-sm">@{account.username}</h3>
                        {isZernio && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-foreground capitalize">
                            {account.platform}
                          </Badge>
                        )}
                      </div>
                      {isZernio && igData?.full_name && (
                        <p className="text-xs font-semibold text-foreground/90 truncate mt-1">{igData.full_name}</p>
                      )}
                      {isInitializing && (
                        <p className="text-primary text-xs font-bold animate-pulse">Analyzing...</p>
                      )}
                    </div>
                  </div>
                  
                  <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => e.stopPropagation()}
                          className="text-muted-foreground hover:text-foreground p-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-all duration-300"
                        >
                          <MoreVertical className="w-3 h-3" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent>
                        {isZernio && account.zernioProfileId && (
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation();
                              goToAccount(account);
                            }}
                          >
                            <Eye className="w-4 h-4 mr-2" />
                            Detailed stats
                          </DropdownMenuItem>
                        )}
                        {isZernio && account.externalProfileUrl && (
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation();
                              window.open(account.externalProfileUrl!, '_blank', 'noopener,noreferrer');
                            }}
                          >
                            <ExternalLink className="w-4 h-4 mr-2" />
                            Open profile
                          </DropdownMenuItem>
                        )}
                        {!isZernio && !isInitializing && (
                          <DropdownMenuItem 
                            onClick={(e) => {
                              e.stopPropagation();
                              openTagAssigner(account.id, account.username);
                            }}
                          >
                            <Tag className="w-4 h-4 mr-2" />
                            Manage Tags
                          </DropdownMenuItem>
                        )}
                        {!isZernio && !features.disableAccountDeletion && (
                          <DropdownMenuItem 
                            onClick={(e) => {
                              e.stopPropagation();
                              setAccountToDelete({ id: account.id, username: account.username });
                            }}
                            className="text-destructive focus:text-destructive"
                          >
                            <Trash2 className="w-4 h-4 mr-2" />
                            Remove Account
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                </div>

                {isInitializing ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-3">
                      {[1, 2, 3].map((i) => (
                        <div key={i} className="text-center">
                          <div className="flex items-center justify-center gap-1 mb-1">
                            <div className="w-3 h-3 bg-muted rounded animate-pulse" />
                            <div className="h-2 bg-muted rounded w-12 animate-pulse" />
                          </div>
                          <div className="h-3 bg-muted rounded w-8 mx-auto animate-pulse" />
                        </div>
                      ))}
                    </div>
                    <div className="space-y-2">
                      <div className="h-2 bg-muted rounded w-full animate-pulse" />
                      <div className="h-2 bg-muted rounded w-3/4 animate-pulse" />
                    </div>
                    <div className="text-center">
                      <div className="inline-flex items-center gap-2 text-primary text-xs font-bold">
                        <div className="w-2 h-2 bg-primary rounded-full animate-pulse" />
                        Processing account data...
                      </div>
                    </div>
                  </div>
                ) : isZernio ? (
                  <div className="grid grid-cols-3 gap-3 mb-4">
                    <div className="text-center">
                      <div className="flex items-center justify-center gap-1 mb-1">
                        <Users className="w-3 h-3 text-muted-foreground" />
                        <span className="text-muted-foreground text-xs">
                          {account.platform === "youtube" ? "Subs" : "Followers"}
                        </span>
                      </div>
                      <span className="text-foreground font-bold text-sm">
                        {igData?.followers_count != null ? formatNumber(igData.followers_count) : "—"}
                      </span>
                    </div>
                    <div className="text-center">
                      <div className="flex items-center justify-center gap-1 mb-1">
                        <Users className="w-3 h-3 text-muted-foreground" />
                        <span className="text-muted-foreground text-xs">Following</span>
                      </div>
                      <span className="text-foreground font-bold text-sm">
                        {igData?.following_count != null ? formatNumber(igData.following_count) : "—"}
                      </span>
                    </div>
                    <div className="text-center">
                      <div className="flex items-center justify-center gap-1 mb-1">
                        <Image className="w-3 h-3 text-muted-foreground" />
                        <span className="text-muted-foreground text-xs">Posts</span>
                      </div>
                      <span className="text-foreground font-bold text-sm">
                        {igData?.total_posts != null ? formatNumber(igData.total_posts) : "—"}
                      </span>
                    </div>
                  </div>
                ) : (
                  <>
                     {/* Stats with change indicators */}
                     <div className="grid grid-cols-3 gap-3 mb-4">
                       {(() => {
                         const previousData = previousPeriodData?.[account.platform_user_id];
                         const isTempStatsCard = account.status_text === 'temp';
                         const followerCount = account.platform === 'youtube' ? ytData?.subscriber_count : 
                                              account.platform === 'tiktok' ? ttData?.follower_count : igData?.followers_count;
                         const postCount = account.platform === 'youtube' ? ytData?.total_posts : 
                                          account.platform === 'tiktok' ? ttData?.total_posts : igData?.total_posts;
                         const viewCount = account.platform === 'youtube' ? ytData?.total_views : 
                                          account.platform === 'tiktok' ? ttData?.total_views : igData?.total_views;
                         
                         const followerChange = calculateChange(followerCount, previousData?.followers_count);
                         const postChange = calculateChange(postCount, previousData?.total_posts);
                         const viewChange = calculateChange(viewCount, previousData?.total_views);
                        
                        return (
                          <>
                            <div className="text-center">
                               <div className="flex items-center justify-center gap-1 mb-1">
                                <Users className="w-3 h-3 text-muted-foreground" />
                                 <span className="text-muted-foreground text-xs">
                                   {account.platform === 'youtube' ? 'Subs' : 'Followers'}
                                 </span>
                              </div>
                              <div className="space-y-1">
                                <span className="text-foreground font-bold text-sm">
                                  {formatNumber(followerCount)}
                                </span>
                                 {!isTempStatsCard && (previousData && followerChange !== 0) ? (
                                   <div className={`flex items-center justify-center gap-1 text-xs font-bold ${
                                     followerChange > 0 ? 'text-green-600' : 'text-destructive'
                                   }`}>
                                     {followerChange > 0 ? (
                                       <TrendingUp className="w-2 h-2" />
                                     ) : (
                                       <TrendingDown className="w-2 h-2" />
                                     )}
                                     <span>{followerChange > 0 ? '+' : ''}{formatChange(followerChange)}</span>
                                   </div>
                                 ) : null}
                              </div>
                            </div>
                            
                            <div className="text-center">
                              <div className="flex items-center justify-center gap-1 mb-1">
                                <Image className="w-3 h-3 text-muted-foreground" />
                                <span className="text-muted-foreground text-xs">Posts</span>
                              </div>
                              <div className="space-y-1">
                                {isTempStatsCard ? (
                                  <div className="inline-flex items-center justify-center text-primary">
                                    <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                                  </div>
                                ) : (
                                  <>
                                    <span className="text-foreground font-bold text-sm">
                                      {formatNumber(postCount)}
                                    </span>
                                    {previousData && postChange !== 0 ? (
                                      <div className={`flex items-center justify-center gap-1 text-xs font-bold ${
                                        postChange > 0 ? 'text-green-600' : 'text-destructive'
                                      }`}>
                                        {postChange > 0 ? (
                                          <TrendingUp className="w-2 h-2" />
                                        ) : (
                                          <TrendingDown className="w-2 h-2" />
                                        )}
                                        <span>{postChange > 0 ? '+' : ''}{formatChange(postChange)}</span>
                                      </div>
                                    ) : null}
                                  </>
                                )}
                              </div>
                            </div>
                            
                            <div className="text-center">
                              <div className="flex items-center justify-center gap-1 mb-1">
                                <Eye className="w-3 h-3 text-muted-foreground" />
                                <span className="text-muted-foreground text-xs">Views</span>
                              </div>
                              <div className="space-y-1">
                                {isTempStatsCard ? (
                                  <div className="inline-flex items-center justify-center text-primary">
                                    <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                                  </div>
                                ) : (
                                  <>
                                    <span className="text-foreground font-bold text-sm">
                                      {formatNumber(viewCount)}
                                    </span>
                                    {(previousData && viewChange !== 0) ? (
                                      <div className={`flex items-center justify-center gap-1 text-xs font-bold ${
                                        viewChange > 0 ? 'text-green-600' : 'text-destructive'
                                      }`}>
                                        {viewChange > 0 ? (
                                          <TrendingUp className="w-2 h-2" />
                                        ) : (
                                          <TrendingDown className="w-2 h-2" />
                                        )}
                                        <span>{viewChange > 0 ? '+' : ''}{formatChange(viewChange)}</span>
                                      </div>
                                    ) : null}
                                  </>
                                )}
                              </div>
                            </div>
                          </>
                        );
                      })()}
                    </div>

                    {/* Biography */}
                    {(igData?.biography || ytData?.biography || ttData?.signature) && (
                      <div className="mb-3">
                        <p className="text-muted-foreground text-xs leading-relaxed">
                          {account.platform === 'youtube' 
                            ? (ytData?.biography && (ytData.biography.length > 60 
                                ? `${ytData.biography.substring(0, 60)}...` 
                                : ytData.biography))
                            : account.platform === 'tiktok'
                              ? (ttData?.signature && (ttData.signature.length > 60 
                                  ? `${ttData.signature.substring(0, 60)}...` 
                                  : ttData.signature))
                              : (igData?.biography && (igData.biography.length > 60 
                                  ? `${igData.biography.substring(0, 60)}...` 
                                  : igData.biography))
                          }
                        </p>
                      </div>
                    )}

                    {/* Link in bio and Account Tags */}
                    {(igData?.link_in_bio || accountTags.length > 0) && (
                      <div className="flex items-center justify-between gap-2">
                        {igData?.link_in_bio && (
                          <a 
                            href={igData.link_in_bio} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-primary text-xs flex items-center gap-1 hover:text-primary/80 transition-colors font-bold"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <ExternalLink className="w-3 h-3" />
                            Link in bio
                          </a>
                        )}
                        
                        {accountTags.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {accountTags.slice(0, 2).map((accountTag) => (
                               <Badge
                                key={`${account.id}-${accountTag.tag_id}`}
                                variant="secondary"
                                className="text-xs px-2 py-0 border-2 border-foreground"
                                style={{ 
                                  backgroundColor: `${accountTag.tags.color}20`, 
                                  color: accountTag.tags.color,
                                }}
                              >
                                {accountTag.tags.name}
                              </Badge>
                            ))}
                            {accountTags.length > 2 && (
                              <Badge variant="secondary" className="text-xs px-2 py-0 opacity-60 border-2 border-foreground">
                                +{accountTags.length - 2}
                              </Badge>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          );
          return isTempStatsCard ? (
            <Tooltip key={account.id}>
              <TooltipTrigger asChild>{accountCard}</TooltipTrigger>
              <TooltipContent side="top">Processing…</TooltipContent>
            </Tooltip>
          ) : accountCard;
        })}
      </div>
      )}

      {/* Tag Assigner Dialog */}
      <AccountTagAssigner
        accountId={tagAssignerState.accountId}
        accountUsername={tagAssignerState.accountUsername}
        isOpen={tagAssignerState.isOpen}
        onClose={closeTagAssigner}
        onTagsUpdated={onRefetch}
      />

      {/* Indexing modal – temp status_text accounts */}
      <Dialog open={showIndexingModal} onOpenChange={setShowIndexingModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Loader2 className="h-5 w-5 animate-spin shrink-0" />
              Account is being indexed
            </DialogTitle>
            <DialogDescription>
              Please wait. Detailed stats will be available once indexing is complete. You can still see followers and post count.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setShowIndexingModal(false)}>OK</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog */}
      <AlertDialog open={!!accountToDelete} onOpenChange={() => setAccountToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Account</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove @{accountToDelete?.username} from your accounts? 
              This action cannot be undone and you'll lose all associated analytics data.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction 
              onClick={() => accountToDelete && handleDeleteAccount(accountToDelete.id, accountToDelete.username)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Remove Account
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
