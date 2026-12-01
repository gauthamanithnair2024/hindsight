import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { ArrowLeft, Plus, TrendingUp, TrendingDown, Users, Eye, Heart } from 'lucide-react';
import TetrisLoading from '@/components/ui/tetris-loader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { useState } from 'react';
import { AddAccountToCampaignModal } from './AddAccountToCampaignModal';

interface CampaignDetailProps {
  campaignId: string;
  onBack: () => void;
}

export const CampaignDetail = ({ campaignId, onBack }: CampaignDetailProps) => {
  const queryClient = useQueryClient();
  const [showAddAccount, setShowAddAccount] = useState(false);

  const { data: campaign } = useQuery({
    queryKey: ['campaign', campaignId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('campaigns')
        .select('*')
        .eq('id', campaignId)
        .single();
      if (error) throw error;
      return data;
    },
  });

  const { data: campaignAccounts, isLoading: accountsLoading } = useQuery({
    queryKey: ['campaign-accounts', campaignId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('campaign_accounts')
        .select(`
          *,
          social_accounts:account_id (
            id, username, platform, platform_user_id
          )
        `)
        .eq('campaign_id', campaignId);
      if (error) throw error;
      return data;
    },
  });

  const removeMutation = useMutation({
    mutationFn: async (accountId: string) => {
      const { error } = await supabase
        .from('campaign_accounts')
        .delete()
        .eq('campaign_id', campaignId)
        .eq('account_id', accountId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaign-accounts', campaignId] });
      toast.success('Account removed from campaign');
    },
  });

  const syncMutation = useMutation({
    mutationFn: async () => {
      if (!campaignAccounts || !campaign) return;

      const campaignStart = campaign.start_date;
      const campaignEnd = campaign.end_date;

      for (const ca of campaignAccounts) {
        const account = ca.social_accounts as any;
        if (!account?.platform_user_id) continue;

        let currentFollowers: number | null = null;
        let currentEngagement: number | null = null;
        let currentLikes: number | null = null;
        let currentComments: number | null = null;
        let currentViews: number | null = null;
        let baselineFollowers: number | null = null;
        let baselineLikes: number | null = null;
        let baselineComments: number | null = null;
        let baselineViews: number | null = null;
        let baselineEngagement: number | null = null;
        let usedPostsFallback = false;

        if (account.platform === 'instagram') {
          // Try latest snapshot first
          const { data } = await supabase
            .from('instagram_account_data')
            .select('followers_count, engagement_rate, total_likes, total_comments, total_views')
            .eq('platform_user_id', account.platform_user_id)
            .order('created_at', { ascending: false })
            .limit(1)
            .single();

          if (data) {
            currentFollowers = data.followers_count;
            currentEngagement = data.engagement_rate;
            currentLikes = data.total_likes;
            currentComments = data.total_comments;
            currentViews = data.total_views;
          }

          // Try baseline snapshot (closest to campaign start)
          if (!ca.baseline_followers && ca.baseline_followers !== 0) {
            const { data: baselineSnap } = await supabase
              .from('instagram_account_data')
              .select('followers_count, engagement_rate, total_likes, total_comments, total_views')
              .eq('platform_user_id', account.platform_user_id)
              .lte('created_at', campaignStart)
              .order('created_at', { ascending: false })
              .limit(1)
              .single();

            if (baselineSnap) {
              baselineFollowers = baselineSnap.followers_count;
              baselineEngagement = baselineSnap.engagement_rate;
              baselineLikes = baselineSnap.total_likes;
              baselineComments = baselineSnap.total_comments;
              baselineViews = baselineSnap.total_views;
            }
          }

          // Fallback: compute from posts during campaign period
          if (!data || (!ca.baseline_followers && !baselineFollowers)) {
            const { data: posts } = await supabase
              .from('instagram_posts')
              .select('likes, comments, views')
              .eq('platform_user_id', account.platform_user_id)
              .gte('created_time', campaignStart)
              .lte('created_time', campaignEnd);

            if (posts && posts.length > 0) {
              usedPostsFallback = true;
              const postLikes = posts.reduce((s, p) => s + (p.likes || 0), 0);
              const postComments = posts.reduce((s, p) => s + (p.comments || 0), 0);
              const postViews = posts.reduce((s, p) => s + (p.views || 0), 0);

              // If no snapshot current, use post totals as current with baseline 0
              if (!data) {
                currentLikes = postLikes;
                currentComments = postComments;
                currentViews = postViews;
              }
              // If no baseline, set baseline so delta = post metrics during campaign
              if (!ca.baseline_followers && !baselineFollowers) {
                baselineLikes = (currentLikes || 0) - postLikes;
                baselineComments = (currentComments || 0) - postComments;
                baselineViews = (currentViews || 0) - postViews;
              }
            }
          }
        } else if (account.platform === 'youtube') {
          const { data } = await supabase
            .from('youtube_account_data')
            .select('subscriber_count, engagement_rate, total_likes, total_comments, total_views')
            .eq('platform_user_id', account.platform_user_id)
            .order('created_at', { ascending: false })
            .limit(1)
            .single();
          if (data) {
            currentFollowers = data.subscriber_count;
            currentEngagement = Number(data.engagement_rate);
            currentLikes = Number(data.total_likes);
            currentComments = Number(data.total_comments);
            currentViews = Number(data.total_views);
          }

          // Fallback to youtube_posts
          if (!data || (!ca.baseline_followers && ca.baseline_followers !== 0)) {
            const { data: posts } = await supabase
              .from('youtube_posts')
              .select('likes, comments, views')
              .eq('platform_user_id', account.platform_user_id)
              .gte('published_at', campaignStart)
              .lte('published_at', campaignEnd);

            if (posts && posts.length > 0) {
              usedPostsFallback = true;
              const postLikes = posts.reduce((s, p) => s + Number(p.likes || 0), 0);
              const postComments = posts.reduce((s, p) => s + Number(p.comments || 0), 0);
              const postViews = posts.reduce((s, p) => s + Number(p.views || 0), 0);

              if (!data) {
                currentLikes = postLikes;
                currentComments = postComments;
                currentViews = postViews;
              }
              if (!ca.baseline_followers && ca.baseline_followers !== 0) {
                baselineLikes = (currentLikes || 0) - postLikes;
                baselineComments = (currentComments || 0) - postComments;
                baselineViews = (currentViews || 0) - postViews;
              }
            }
          }
        } else if (account.platform === 'tiktok') {
          const { data } = await supabase
            .from('tiktok_account_data')
            .select('follower_count, engagement_rate, total_likes, total_comments, total_views')
            .eq('platform_user_id', account.platform_user_id)
            .order('created_at', { ascending: false })
            .limit(1)
            .single();
          if (data) {
            currentFollowers = data.follower_count;
            currentEngagement = data.engagement_rate;
            currentLikes = Number(data.total_likes);
            currentComments = Number(data.total_comments);
            currentViews = Number(data.total_views);
          }

          // Fallback to tiktok_posts
          if (!data || (!ca.baseline_followers && ca.baseline_followers !== 0)) {
            const { data: posts } = await supabase
              .from('tiktok_posts')
              .select('likes, comments, views')
              .eq('platform_user_id', account.platform_user_id)
              .gte('created_time', campaignStart)
              .lte('created_time', campaignEnd);

            if (posts && posts.length > 0) {
              usedPostsFallback = true;
              const postLikes = posts.reduce((s, p) => s + Number(p.likes || 0), 0);
              const postComments = posts.reduce((s, p) => s + Number(p.comments || 0), 0);
              const postViews = posts.reduce((s, p) => s + Number(p.views || 0), 0);

              if (!data) {
                currentLikes = postLikes;
                currentComments = postComments;
                currentViews = postViews;
              }
              if (!ca.baseline_followers && ca.baseline_followers !== 0) {
                baselineLikes = (currentLikes || 0) - postLikes;
                baselineComments = (currentComments || 0) - postComments;
                baselineViews = (currentViews || 0) - postViews;
              }
            }
          }
        }

        const updateData: any = {
          current_followers: currentFollowers,
          current_engagement_rate: currentEngagement,
          current_total_likes: currentLikes,
          current_total_comments: currentComments,
          current_total_views: currentViews,
          last_synced_at: new Date().toISOString(),
        };

        // Set baseline: prefer snapshot near campaign start, then posts-based fallback
        if (!ca.baseline_followers && ca.baseline_followers !== 0) {
          // Only set baseline_followers if we have a real snapshot (not posts-based backfill)
          updateData.baseline_followers = baselineFollowers ?? (usedPostsFallback ? null : currentFollowers);
          updateData.baseline_engagement_rate = baselineEngagement ?? (usedPostsFallback ? null : currentEngagement);
          updateData.baseline_total_likes = baselineLikes ?? currentLikes;
          updateData.baseline_total_comments = baselineComments ?? currentComments;
          updateData.baseline_total_views = baselineViews ?? currentViews;
        }

        await supabase
          .from('campaign_accounts')
          .update(updateData)
          .eq('id', ca.id);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['campaign-accounts', campaignId] });
      toast.success('Campaign data synced');
    },
    onError: () => {
      toast.error('Failed to sync data');
    },
  });

  const getDelta = (current: number | null, baseline: number | null) => {
    if (current == null || baseline == null) return null;
    return current - baseline;
  };

  const getPercentDelta = (current: number | null, baseline: number | null) => {
    if (current == null || baseline == null || baseline === 0) return null;
    return ((current - baseline) / baseline) * 100;
  };

  const formatDelta = (delta: number | null) => {
    if (delta == null) return '—';
    const sign = delta >= 0 ? '+' : '';
    if (Math.abs(delta) >= 1000000) return `${sign}${(delta / 1000000).toFixed(1)}M`;
    if (Math.abs(delta) >= 1000) return `${sign}${(delta / 1000).toFixed(1)}K`;
    return `${sign}${delta.toLocaleString()}`;
  };

  const now = new Date();
  const start = campaign ? new Date(campaign.start_date) : now;
  const end = campaign ? new Date(campaign.end_date) : now;
  const computedStatus = now < start ? 'upcoming' : now > end ? 'completed' : 'active';

  // Check if any accounts are using posts-based backfill (no follower snapshots)
  const hasBackfilledAccounts = campaignAccounts?.some(
    ca => ca.baseline_followers == null && (ca.baseline_total_likes != null || ca.baseline_total_views != null)
  );

  // Aggregate deltas
  const totalFollowerDelta = campaignAccounts?.reduce((sum, ca) => {
    const d = getDelta(ca.current_followers, ca.baseline_followers);
    return sum + (d || 0);
  }, 0) || 0;

  const totalLikesDelta = campaignAccounts?.reduce((sum, ca) => {
    const d = getDelta(ca.current_total_likes, ca.baseline_total_likes);
    return sum + (d || 0);
  }, 0) || 0;

  const totalViewsDelta = campaignAccounts?.reduce((sum, ca) => {
    const d = getDelta(ca.current_total_views, ca.baseline_total_views);
    return sum + (d || 0);
  }, 0) || 0;

  return (
    <div>
      <div className="flex items-center gap-3 p-4 border-b-2 border-foreground">
        <Button variant="outline" size="sm" onClick={onBack} className="border-2 border-foreground">
          <ArrowLeft className="h-4 w-4 mr-1" />
          Back
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold">{campaign?.name || 'Campaign'}</h1>
            <Badge variant={computedStatus === 'active' ? 'default' : 'secondary'}>{computedStatus}</Badge>
          </div>
          {campaign && (
            <p className="text-xs text-muted-foreground mt-0.5">
              {format(start, 'MMM d, yyyy')} — {format(end, 'MMM d, yyyy')}
            </p>
          )}
        </div>
        <Button
          onClick={() => syncMutation.mutate()}
          disabled={syncMutation.isPending}
          variant="outline"
          className="border-2 border-foreground"
        >
          {syncMutation.isPending ? 'Syncing...' : 'Sync Data'}
        </Button>
        <Button onClick={() => setShowAddAccount(true)}>
          <Plus className="h-4 w-4 mr-1" />
          Add Account
        </Button>
      </div>

      <div className="p-6 max-w-5xl mx-auto space-y-6">
        {/* Summary cards */}
        {campaignAccounts && campaignAccounts.length > 0 && (
          <div className="grid grid-cols-3 gap-4">
            <Card className="border-2 border-foreground shadow-brutal-sm">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Users className="h-4 w-4" />
                  <span className="text-xs font-bold uppercase">Follower Growth</span>
                </div>
                <div className={`text-2xl font-bold ${hasBackfilledAccounts ? 'text-muted-foreground' : totalFollowerDelta >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {hasBackfilledAccounts ? 'N/A' : formatDelta(totalFollowerDelta)}
                </div>
              </CardContent>
            </Card>
            <Card className="border-2 border-foreground shadow-brutal-sm">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Heart className="h-4 w-4" />
                  <span className="text-xs font-bold uppercase">Likes Growth</span>
                </div>
                <div className={`text-2xl font-bold ${totalLikesDelta >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {formatDelta(totalLikesDelta)}
                </div>
              </CardContent>
            </Card>
            <Card className="border-2 border-foreground shadow-brutal-sm">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Eye className="h-4 w-4" />
                  <span className="text-xs font-bold uppercase">Views Growth</span>
                </div>
                <div className={`text-2xl font-bold ${totalViewsDelta >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {formatDelta(totalViewsDelta)}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Account list */}
        <div>
          <h2 className="text-lg font-bold mb-3">Tracked Accounts</h2>
          {accountsLoading ? (
            <div className="flex items-center justify-center py-8">
              <TetrisLoading size="sm" speed="fast" />
            </div>
          ) : !campaignAccounts || campaignAccounts.length === 0 ? (
            <Card className="border-2 border-foreground shadow-brutal-sm">
              <CardContent className="flex flex-col items-center py-8">
                <p className="text-muted-foreground mb-3">No accounts added yet</p>
                <Button onClick={() => setShowAddAccount(true)} variant="outline">
                  <Plus className="h-4 w-4 mr-1" /> Add Account
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {campaignAccounts.map((ca) => {
                const account = ca.social_accounts as any;
                const isBackfilled = ca.baseline_followers == null && (ca.baseline_total_likes != null || ca.baseline_total_views != null);
                const followerDelta = isBackfilled ? null : getDelta(ca.current_followers, ca.baseline_followers);
                const followerPct = isBackfilled ? null : getPercentDelta(ca.current_followers, ca.baseline_followers);
                const likesDelta = getDelta(ca.current_total_likes, ca.baseline_total_likes);
                const viewsDelta = getDelta(ca.current_total_views, ca.baseline_total_views);

                return (
                  <Card key={ca.id} className="border-2 border-foreground shadow-brutal-sm">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold">@{account?.username}</span>
                              <Badge variant="outline" className="text-[10px]">{account?.platform}</Badge>
                            </div>
                            {ca.last_synced_at && (
                              <p className="text-[10px] text-muted-foreground mt-0.5">
                                Last synced: {format(new Date(ca.last_synced_at), 'MMM d, h:mm a')}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-6">
                          <div className="text-right">
                            <p className="text-[10px] text-muted-foreground uppercase font-bold">Followers</p>
                            <div className="flex items-center gap-1">
                              {followerDelta != null && (
                                followerDelta >= 0
                                  ? <TrendingUp className="h-3 w-3 text-green-600" />
                                  : <TrendingDown className="h-3 w-3 text-red-600" />
                              )}
                              <span className={`text-sm font-bold ${isBackfilled ? 'text-muted-foreground' : followerDelta != null ? (followerDelta >= 0 ? 'text-green-600' : 'text-red-600') : ''}`}>
                                {isBackfilled ? 'N/A' : formatDelta(followerDelta)}
                              </span>
                              {followerPct != null && (
                                <span className="text-[10px] text-muted-foreground">
                                  ({followerPct >= 0 ? '+' : ''}{followerPct.toFixed(1)}%)
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="text-right">
                            <p className="text-[10px] text-muted-foreground uppercase font-bold">Likes</p>
                            <span className={`text-sm font-bold ${likesDelta != null ? (likesDelta >= 0 ? 'text-green-600' : 'text-red-600') : ''}`}>
                              {formatDelta(likesDelta)}
                            </span>
                          </div>

                          <div className="text-right">
                            <p className="text-[10px] text-muted-foreground uppercase font-bold">Views</p>
                            <span className={`text-sm font-bold ${viewsDelta != null ? (viewsDelta >= 0 ? 'text-green-600' : 'text-red-600') : ''}`}>
                              {formatDelta(viewsDelta)}
                            </span>
                          </div>

                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeMutation.mutate(account?.id)}
                            className="text-destructive"
                          >
                            Remove
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <AddAccountToCampaignModal
        open={showAddAccount}
        onOpenChange={setShowAddAccount}
        campaignId={campaignId}
        existingAccountIds={campaignAccounts?.map((ca) => (ca.social_accounts as any)?.id).filter(Boolean) || []}
      />
    </div>
  );
};
