import { useState } from 'react';
import { PageLoading } from '@/components/ui/loading';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useClientFilteredAccountIds } from '@/hooks/useClientFilteredAccountIds';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { SidebarInset } from '@/components/ui/sidebar';
import { PageHeader } from '@/components/layout/PageHeader';
import { BarChart3, X, Instagram, Youtube, Video, Crown, Search } from 'lucide-react';
import { AccountData } from '@/types/accountTypes';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatNumber } from '@/utils/accountUtils';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

const PlatformIcon = ({ platform }: { platform: string }) => {
  switch (platform) {
    case 'youtube': return <Youtube className="h-4 w-4 text-red-500" />;
    case 'tiktok': return <Video className="h-4 w-4 text-cyan-500" />;
    default: return <Instagram className="h-4 w-4 text-purple-500" />;
  }
};

const getData = (account: AccountData) => {
  const p = account.platform || 'instagram';
  return p === 'youtube' ? account.youtubeData
    : p === 'tiktok' ? account.tiktokData
    : account.instagramData;
};

const getFollowers = (d: any) => d?.followers_count ?? d?.subscriber_count ?? d?.follower_count ?? 0;

interface MetricRow {
  label: string;
  key: string;
  getValue: (d: any) => number;
  format: (v: number) => string;
  higherIsBetter?: boolean;
  category: string;
}

const metricRows: MetricRow[] = [
  // Audience
  { label: 'Followers / Subscribers', key: 'followers', getValue: d => getFollowers(d), format: formatNumber, higherIsBetter: true, category: 'Audience' },
  { label: 'Following', key: 'following', getValue: d => d?.following_count ?? 0, format: formatNumber, higherIsBetter: false, category: 'Audience' },
  // Content
  { label: 'Total Posts', key: 'posts', getValue: d => d?.total_posts ?? 0, format: formatNumber, higherIsBetter: true, category: 'Content' },
  { label: 'Video Posts', key: 'videos', getValue: d => d?.video_posts ?? d?.short_videos ?? 0, format: formatNumber, higherIsBetter: undefined, category: 'Content' },
  { label: 'Image / Long Posts', key: 'images', getValue: d => d?.image_posts ?? d?.long_videos ?? 0, format: formatNumber, higherIsBetter: undefined, category: 'Content' },
  // Engagement
  { label: 'Engagement Rate', key: 'engagement', getValue: d => d?.engagement_rate ?? 0, format: v => `${v.toFixed(2)}%`, higherIsBetter: true, category: 'Engagement' },
  { label: 'Avg Likes', key: 'avgLikes', getValue: d => d?.avg_likes ?? 0, format: formatNumber, higherIsBetter: true, category: 'Engagement' },
  { label: 'Avg Comments', key: 'avgComments', getValue: d => d?.avg_comments ?? 0, format: formatNumber, higherIsBetter: true, category: 'Engagement' },
  { label: 'Avg Views', key: 'avgViews', getValue: d => d?.avg_views ?? 0, format: formatNumber, higherIsBetter: true, category: 'Engagement' },
  // Totals
  { label: 'Total Likes', key: 'totalLikes', getValue: d => d?.total_likes ?? 0, format: formatNumber, higherIsBetter: true, category: 'Totals' },
  { label: 'Total Comments', key: 'totalComments', getValue: d => d?.total_comments ?? 0, format: formatNumber, higherIsBetter: true, category: 'Totals' },
  { label: 'Total Views', key: 'totalViews', getValue: d => d?.total_views ?? 0, format: formatNumber, higherIsBetter: true, category: 'Totals' },
];

const Compare = () => {
  const { user } = useAuth();
  const { filteredAccountIds: clientFilteredAccountIds } = useClientFilteredAccountIds();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState<'all' | 'instagram' | 'youtube' | 'tiktok'>('all');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const { data: accountsRaw = [], isLoading: accountsLoading } = useQuery({
    queryKey: ['compare-accounts', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('v_account_summaries')
        .select('*')
        .eq('client_id', user?.id);
      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  const accounts = clientFilteredAccountIds === null
    ? accountsRaw
    : accountsRaw.filter((a: { account_id: string }) => clientFilteredAccountIds?.includes(a.account_id));

  const { data: selectedAccounts = [], isLoading: selectedLoading } = useQuery({
    queryKey: ['compare-selected', selectedIds],
    queryFn: async () => {
      if (selectedIds.length === 0) return [];
      const results: AccountData[] = [];
      for (const id of selectedIds) {
        const acc = accounts.find((a: any) => a.account_id === id);
        if (!acc) continue;
        let platformData = null;
        if (acc.platform === 'instagram' && acc.platform_user_id) {
          const { data } = await supabase.from('instagram_account_data').select('*').eq('platform_user_id', acc.platform_user_id).order('updated_at', { ascending: false }).limit(1).maybeSingle();
          platformData = data;
        } else if (acc.platform === 'youtube' && acc.platform_user_id) {
          const { data } = await supabase.from('youtube_account_data').select('*').eq('platform_user_id', acc.platform_user_id).order('updated_at', { ascending: false }).limit(1).maybeSingle();
          platformData = data;
        } else if (acc.platform === 'tiktok' && acc.platform_user_id) {
          const { data } = await supabase.from('tiktok_account_data').select('*').eq('platform_user_id', acc.platform_user_id).order('updated_at', { ascending: false }).limit(1).maybeSingle();
          platformData = data;
        }
        results.push({
          id: acc.account_id!,
          username: acc.username!,
          platform: acc.platform || 'instagram',
          instagramData: acc.platform === 'instagram' ? platformData : null,
          youtubeData: acc.platform === 'youtube' ? platformData : null,
          tiktokData: acc.platform === 'tiktok' ? platformData : null,
          platform_user_id: acc.platform_user_id,
        });
      }
      return results;
    },
    enabled: selectedIds.length > 0 && accounts.length > 0,
  });

  // Compute winners per metric
  const winners: Record<string, string> = {};
  if (selectedAccounts.length >= 2) {
    metricRows.forEach(m => {
      if (m.higherIsBetter === undefined) return;
      let bestId = '';
      let bestVal = -Infinity;
      selectedAccounts.forEach(a => {
        const d = getData(a);
        const v = m.getValue(d);
        const compare = m.higherIsBetter ? v > bestVal : v < bestVal;
        if (v > 0 && compare) { bestVal = v; bestId = a.id; }
      });
      if (bestId) winners[m.key] = bestId;
    });
  }

  const addAccount = (id: string) => {
    if (!selectedIds.includes(id) && selectedIds.length < 5) {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const removeAccount = (id: string) => {
    setSelectedIds(selectedIds.filter(i => i !== id));
  };

  const groupedMetrics = metricRows.reduce<Record<string, MetricRow[]>>((acc, m) => {
    if (!acc[m.category]) acc[m.category] = [];
    acc[m.category].push(m);
    return acc;
  }, {});

  return (
    <div className="min-h-screen flex w-full bg-background">
      <AppSidebar />
      <SidebarInset>
        <PageHeader title="Compare Accounts" description="Side-by-side metric comparison" icon={BarChart3} />
        {accountsLoading ? (
          <PageLoading />
        ) : (
          <div className="flex-1 p-4 md:p-6 overflow-auto">
            <div className="max-w-7xl mx-auto space-y-5">
              {/* Selector */}
              <div className="border-2 border-foreground p-4 bg-card shadow-brutal-sm space-y-3">
                <p className="text-sm font-bold text-foreground">Select 2–5 accounts to compare</p>
                
                {/* Selected accounts badges */}
                <div className="flex flex-wrap items-center gap-2">
                  {selectedIds.map(id => {
                    const acc = accounts.find((a: any) => a.account_id === id);
                    return (
                      <Badge key={id} variant="secondary" className="flex items-center gap-1.5 px-3 py-1.5 border-2 border-foreground text-sm">
                        <PlatformIcon platform={acc?.platform || 'instagram'} />
                        @{acc?.username}
                        <button onClick={() => removeAccount(id)} className="ml-1 hover:text-destructive transition-colors">
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </Badge>
                    );
                  })}
                </div>

                {/* Platform filter + search */}
                {selectedIds.length < 5 && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      {(['all', 'instagram', 'youtube', 'tiktok'] as const).map(p => (
                        <Button
                          key={p}
                          variant={platformFilter === p ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => setPlatformFilter(p)}
                          className={cn(
                            'border-2 border-foreground font-bold text-xs',
                            platformFilter === p && 'shadow-brutal-sm'
                          )}
                        >
                          {p === 'all' ? 'All' : (
                            <span className="flex items-center gap-1">
                              <PlatformIcon platform={p} />
                              {p.charAt(0).toUpperCase() + p.slice(1)}
                            </span>
                          )}
                        </Button>
                      ))}
                    </div>
                    
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Search accounts..."
                        value={searchQuery}
                        onChange={e => { setSearchQuery(e.target.value); setDropdownOpen(true); }}
                        onFocus={() => setDropdownOpen(true)}
                        className="pl-10 border-2 border-foreground"
                      />
                    </div>

                    {/* Search results dropdown */}
                    {dropdownOpen && (() => {
                      const query = searchQuery.toLowerCase().replace(/^@/, '');
                      const filtered = accounts
                        .filter((a: any) => !selectedIds.includes(a.account_id) && a.platform_user_id)
                        .filter((a: any) => platformFilter === 'all' || a.platform === platformFilter)
                        .filter((a: any) => {
                          if (!query) return true;
                          const username = (a.username || '').toLowerCase();
                          const displayName = (a.display_name || '').toLowerCase();
                          // fuzzy: check if all chars appear in order
                          const fuzzyMatch = (text: string, q: string) => {
                            let qi = 0;
                            for (let i = 0; i < text.length && qi < q.length; i++) {
                              if (text[i] === q[qi]) qi++;
                            }
                            return qi === q.length;
                          };
                          return username.includes(query) || displayName.includes(query) || fuzzyMatch(username, query);
                        })
                        .slice(0, 10);

                      if (filtered.length === 0) return null;

                      return (
                        <div className="border-2 border-foreground bg-card shadow-brutal-sm max-h-[200px] overflow-y-auto">
                          {filtered.map((a: any) => (
                            <button
                              key={a.account_id}
                              onClick={() => { addAccount(a.account_id); setSearchQuery(''); setDropdownOpen(false); }}
                              className="w-full flex items-center gap-3 px-3 py-2 hover:bg-muted/50 transition-colors text-left border-b border-border/50 last:border-b-0"
                            >
                              <PlatformIcon platform={a.platform} />
                              <span className="font-medium text-sm text-foreground">@{a.username}</span>
                              {a.display_name && <span className="text-xs text-muted-foreground">{a.display_name}</span>}
                              <span className="ml-auto text-xs text-muted-foreground">{formatNumber(a.follower_count || 0)} followers</span>
                            </button>
                          ))}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* Comparison Table */}
              {selectedAccounts.length >= 2 ? (
                <div className="border-2 border-foreground bg-card shadow-brutal-sm overflow-x-auto">
                  <table className="w-full text-sm">
                    {/* Header with profiles */}
                    <thead>
                      <tr className="border-b-2 border-foreground">
                        <th className="text-left p-4 font-bold text-muted-foreground uppercase text-xs tracking-wider min-w-[180px] bg-muted/50">
                          Metric
                        </th>
                        {selectedAccounts.map(a => {
                          const d = getData(a);
                          const profilePic = (d as any)?.profile_picture_url;
                          return (
                            <th key={a.id} className="p-4 text-center min-w-[150px]">
                              <div className="flex flex-col items-center gap-2">
                                {profilePic ? (
                                  <img src={profilePic} alt={a.username} className="w-10 h-10 rounded-full object-cover border-2 border-foreground" />
                                ) : (
                                  <div className="w-10 h-10 rounded-full bg-muted border-2 border-foreground flex items-center justify-center">
                                    <PlatformIcon platform={a.platform || 'instagram'} />
                                  </div>
                                )}
                                <div className="flex items-center gap-1.5">
                                  <PlatformIcon platform={a.platform || 'instagram'} />
                                  <span className="font-bold text-foreground text-xs">@{a.username}</span>
                                </div>
                              </div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(groupedMetrics).map(([category, metrics]) => (
                        <>
                          <tr key={`cat-${category}`} className="bg-muted/30">
                            <td colSpan={selectedAccounts.length + 1} className="px-4 py-2 font-bold text-xs text-muted-foreground uppercase tracking-widest border-b border-border">
                              {category}
                            </td>
                          </tr>
                          {metrics.map((m, idx) => (
                            <tr key={m.key} className={cn('border-b border-border/50 hover:bg-muted/20 transition-colors', idx === metrics.length - 1 && 'border-b-2 border-foreground/20')}>
                              <td className="px-4 py-3 text-muted-foreground font-medium">{m.label}</td>
                              {selectedAccounts.map(a => {
                                const d = getData(a);
                                const val = m.getValue(d);
                                const isWinner = winners[m.key] === a.id && selectedAccounts.length >= 2;
                                return (
                                  <td key={a.id} className="px-4 py-3 text-center">
                                    <span className={cn(
                                      'font-semibold inline-flex items-center gap-1.5',
                                      isWinner ? 'text-green-600 dark:text-green-400' : 'text-foreground'
                                    )}>
                                      {isWinner && <Crown className="h-3.5 w-3.5" />}
                                      {m.format(val)}
                                    </span>
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </>
                      ))}
                      {/* Computed ratio rows */}
                      <tr className="bg-muted/30">
                        <td colSpan={selectedAccounts.length + 1} className="px-4 py-2 font-bold text-xs text-muted-foreground uppercase tracking-widest border-b border-border">
                          Ratios & Insights
                        </td>
                      </tr>
                      <tr className="border-b border-border/50 hover:bg-muted/20">
                        <td className="px-4 py-3 text-muted-foreground font-medium">
                          <Tooltip>
                            <TooltipTrigger className="underline decoration-dotted cursor-help">Likes / Follower</TooltipTrigger>
                            <TooltipContent>Average likes divided by followers – shows how engaged the audience is</TooltipContent>
                          </Tooltip>
                        </td>
                        {selectedAccounts.map(a => {
                          const d = getData(a);
                          const followers = getFollowers(d);
                          const avgLikes = (d as any)?.avg_likes ?? 0;
                          const ratio = followers > 0 ? ((avgLikes / followers) * 100) : 0;
                          return (
                            <td key={a.id} className="px-4 py-3 text-center font-semibold text-foreground">
                              {ratio.toFixed(2)}%
                            </td>
                          );
                        })}
                      </tr>
                      <tr className="border-b border-border/50 hover:bg-muted/20">
                        <td className="px-4 py-3 text-muted-foreground font-medium">
                          <Tooltip>
                            <TooltipTrigger className="underline decoration-dotted cursor-help">Comments / Likes</TooltipTrigger>
                            <TooltipContent>Ratio of comments to likes – higher means more real conversation</TooltipContent>
                          </Tooltip>
                        </td>
                        {selectedAccounts.map(a => {
                          const d = getData(a);
                          const avgLikes = (d as any)?.avg_likes ?? 0;
                          const avgComments = (d as any)?.avg_comments ?? 0;
                          const ratio = avgLikes > 0 ? ((avgComments / avgLikes) * 100) : 0;
                          return (
                            <td key={a.id} className="px-4 py-3 text-center font-semibold text-foreground">
                              {ratio.toFixed(1)}%
                            </td>
                          );
                        })}
                      </tr>
                      <tr className="border-b border-border/50 hover:bg-muted/20">
                        <td className="px-4 py-3 text-muted-foreground font-medium">
                          <Tooltip>
                            <TooltipTrigger className="underline decoration-dotted cursor-help">Views / Follower</TooltipTrigger>
                            <TooltipContent>Average views per follower – shows content reach beyond the follower base</TooltipContent>
                          </Tooltip>
                        </td>
                        {selectedAccounts.map(a => {
                          const d = getData(a);
                          const followers = getFollowers(d);
                          const avgViews = (d as any)?.avg_views ?? 0;
                          const ratio = followers > 0 ? (avgViews / followers) : 0;
                          return (
                            <td key={a.id} className="px-4 py-3 text-center font-semibold text-foreground">
                              {ratio.toFixed(2)}x
                            </td>
                          );
                        })}
                      </tr>
                      <tr className="border-b border-foreground/20 hover:bg-muted/20">
                        <td className="px-4 py-3 text-muted-foreground font-medium">
                          <Tooltip>
                            <TooltipTrigger className="underline decoration-dotted cursor-help">Video Content %</TooltipTrigger>
                            <TooltipContent>Percentage of content that is video-based</TooltipContent>
                          </Tooltip>
                        </td>
                        {selectedAccounts.map(a => {
                          const d = getData(a);
                          const total = (d as any)?.total_posts ?? 0;
                          const videos = (d as any)?.video_posts ?? (d as any)?.short_videos ?? 0;
                          const pct = total > 0 ? ((videos / total) * 100) : 0;
                          return (
                            <td key={a.id} className="px-4 py-3 text-center font-semibold text-foreground">
                              {pct.toFixed(0)}%
                            </td>
                          );
                        })}
                      </tr>
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="border-2 border-foreground p-16 text-center bg-card shadow-brutal-sm">
                  <BarChart3 className="h-14 w-14 text-muted-foreground mx-auto mb-4" />
                  <p className="text-lg font-bold text-foreground mb-1">Select at least 2 accounts</p>
                  <p className="text-muted-foreground text-sm">Pick accounts above to see a detailed side-by-side comparison of all their metrics.</p>
                </div>
              )}

              {selectedLoading && selectedIds.length > 0 && (
                <div className="text-center text-muted-foreground text-sm py-4">Loading account data...</div>
              )}
            </div>
          </div>
        )}
      </SidebarInset>
    </div>
  );
};

export default Compare;
