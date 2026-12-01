import { useState, useMemo } from 'react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AccountData } from '@/types/accountTypes';
import { formatNumber } from '@/utils/accountUtils';
import {
  Search, ArrowUpDown, Filter, X, Heart, MessageCircle, Eye,
  ExternalLink, Calendar, Video, Image, TrendingUp, SlidersHorizontal,
  ChevronDown, FileText, Copy, Mic
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';

interface PostsTabProps {
  account: AccountData;
  filteredPosts?: any[];
  selectedDateRange?: string;
}

type SortField = 'date' | 'likes' | 'comments' | 'views' | 'engagement';
type SortOrder = 'asc' | 'desc';
type ContentFilter = 'all' | 'video' | 'image';
type PerformanceFilter = 'all' | 'excellent' | 'good' | 'average' | 'below-average';

export const PostsTab = ({ account, filteredPosts = [], selectedDateRange = 'Last 30 Days' }: PostsTabProps) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [contentFilter, setContentFilter] = useState<ContentFilter>('all');
  const [performanceFilter, setPerformanceFilter] = useState<PerformanceFilter>('all');
  const [minLikes, setMinLikes] = useState(0);
  const [minViews, setMinViews] = useState(0);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [visibleCount, setVisibleCount] = useState(25);
  const [transcriptOpenId, setTranscriptOpenId] = useState<string | null>(null);
  const [transcribingPostId, setTranscribingPostId] = useState<string | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const isYouTube = account.platform === 'youtube';
  const isTikTok = account.platform === 'tiktok';

  // Process posts with computed fields
  const processedPosts = useMemo(() => {
    if (!filteredPosts?.length) return [];

    const totalEngagements = filteredPosts.map((p: any) => (p.likes || 0) + (p.comments || 0));
    const avgEng = totalEngagements.reduce((a, b) => a + b, 0) / totalEngagements.length || 1;

    return filteredPosts.map((post: any) => {
      const likes = post.likes || 0;
      const comments = post.comments || 0;
      const views = post.views || 0;
      const totalEng = likes + comments;
      const ratio = totalEng / avgEng;
      const performance: PerformanceFilter =
        ratio >= 2.0 ? 'excellent' :
        ratio >= 1.3 ? 'good' :
        ratio >= 0.7 ? 'average' : 'below-average';

      const dateStr = post.created_time || post.published_at || post.created_at;
      const dateObj = dateStr ? new Date(dateStr) : null;
      const isVideo = isYouTube ? true : isTikTok ? true : post.is_video_post;
      const caption = post.caption || post.title || post.description || '';
      const url = isYouTube
        ? (post.url || `https://www.youtube.com/watch?v=${post.video_id || ''}`)
        : isTikTok
        ? (post.url || `https://www.tiktok.com/@${account.username}/video/${post.post_id || ''}`)
        : (post.url || `https://instagram.com/p/${post.shortcode || ''}`);

      return {
        ...post,
        likes, comments, views, totalEng, performance, dateObj, isVideo, caption, postUrl: url,
      };
    });
  }, [filteredPosts, isYouTube, isTikTok, account.username]);

  // Filter and sort
  const displayPosts = useMemo(() => {
    let posts = [...processedPosts];

    // Search
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      posts = posts.filter(p => p.caption.toLowerCase().includes(term));
    }

    // Content type
    if (contentFilter === 'video') posts = posts.filter(p => p.isVideo);
    if (contentFilter === 'image') posts = posts.filter(p => !p.isVideo);

    // Performance
    if (performanceFilter !== 'all') posts = posts.filter(p => p.performance === performanceFilter);

    // Min thresholds
    if (minLikes > 0) posts = posts.filter(p => p.likes >= minLikes);
    if (minViews > 0) posts = posts.filter(p => p.views >= minViews);

    // Sort
    posts.sort((a, b) => {
      let aVal: number, bVal: number;
      switch (sortField) {
        case 'likes': aVal = a.likes; bVal = b.likes; break;
        case 'comments': aVal = a.comments; bVal = b.comments; break;
        case 'views': aVal = a.views; bVal = b.views; break;
        case 'engagement': aVal = a.totalEng; bVal = b.totalEng; break;
        default: aVal = a.dateObj?.getTime() || 0; bVal = b.dateObj?.getTime() || 0;
      }
      return sortOrder === 'desc' ? bVal - aVal : aVal - bVal;
    });

    return posts;
  }, [processedPosts, searchTerm, sortField, sortOrder, contentFilter, performanceFilter, minLikes, minViews]);

  const activeFilters = [
    contentFilter !== 'all' ? contentFilter : null,
    performanceFilter !== 'all' ? performanceFilter : null,
    minLikes > 0 ? `≥${formatNumber(minLikes)} likes` : null,
    minViews > 0 ? `≥${formatNumber(minViews)} views` : null,
    searchTerm ? `"${searchTerm}"` : null,
  ].filter(Boolean);

  const clearFilters = () => {
    setSearchTerm('');
    setContentFilter('all');
    setPerformanceFilter('all');
    setMinLikes(0);
    setMinViews(0);
  };

  const handleTranscribe = async (post: { id?: string; cdn_link?: string | null }) => {
    const instagramPostId = post.id;
    const cdnLink = post.cdn_link;
    if (!cdnLink || !instagramPostId) {
      toast({ title: 'Cannot transcribe', description: 'Video URL not available.', variant: 'destructive' });
      return;
    }
    setTranscribingPostId(instagramPostId);
    try {
      const { error } = await supabase.functions.invoke('transcribe-reel', {
        body: { cdn_link: cdnLink, instagram_post_id: instagramPostId },
      });
      if (error) throw error;
      await queryClient.invalidateQueries({ queryKey: ['filtered-posts', account.id] });
      toast({ title: 'Transcribed', description: 'Transcript is ready.' });
    } catch (e) {
      toast({
        title: 'Transcription failed',
        description: e instanceof Error ? e.message : 'Could not transcribe reel.',
        variant: 'destructive',
      });
    } finally {
      setTranscribingPostId(null);
    }
  };

  const canTranscribe = (post: { isVideo?: boolean; transcript?: string | null; cdn_link?: string | null }) =>
    !isYouTube && !isTikTok && post.isVideo && post.cdn_link &&
    (!post.transcript || String(post.transcript).trim() === '');

  const perfColors: Record<string, string> = {
    'excellent': 'bg-green-500/15 text-green-700 dark:text-green-400 border-green-500/30',
    'good': 'bg-yellow-500/15 text-yellow-700 dark:text-yellow-400 border-yellow-500/30',
    'average': 'bg-muted text-muted-foreground border-border',
    'below-average': 'bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30',
  };

  const perfLabels: Record<string, string> = {
    'excellent': '🚀 Top Performer',
    'good': '⭐ Great',
    'average': 'Average',
    'below-average': '⚠ Below Avg',
  };

  // Summary stats for filtered results
  const stats = useMemo(() => {
    if (!displayPosts.length) return null;
    return {
      totalLikes: displayPosts.reduce((s, p) => s + p.likes, 0),
      totalComments: displayPosts.reduce((s, p) => s + p.comments, 0),
      totalViews: displayPosts.reduce((s, p) => s + p.views, 0),
      avgLikes: Math.round(displayPosts.reduce((s, p) => s + p.likes, 0) / displayPosts.length),
      avgViews: Math.round(displayPosts.reduce((s, p) => s + p.views, 0) / displayPosts.length),
    };
  }, [displayPosts]);

  if (!filteredPosts?.length) {
    const isFiltered = selectedDateRange !== 'All Time';
    return (
      <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-8 text-center space-y-2">
        <p className="text-muted-foreground">
          {isFiltered
            ? `No posts found for the selected time range "${selectedDateRange}". Try changing the date filter to "All Time" to see all posts.`
            : 'No posts available. Posts data hasn\'t been fetched yet.'}
        </p>
      </Card>
    );
  }

  const visiblePosts = displayPosts.slice(0, visibleCount);

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-foreground">All Posts</h2>

      {/* Filters Card */}
      <Card className="border-2 border-foreground bg-card shadow-brutal-sm p-4 space-y-4">
        {/* Search + Primary Controls */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by caption, title..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>

          <Select value={`${sortField}-${sortOrder}`} onValueChange={v => {
            const [f, o] = v.split('-');
            setSortField(f as SortField);
            setSortOrder(o as SortOrder);
          }}>
            <SelectTrigger className="w-[180px]">
              <ArrowUpDown className="h-4 w-4 mr-2" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="date-desc">Newest First</SelectItem>
              <SelectItem value="date-asc">Oldest First</SelectItem>
              <SelectItem value="likes-desc">Most Likes</SelectItem>
              <SelectItem value="likes-asc">Least Likes</SelectItem>
              <SelectItem value="views-desc">Most Views</SelectItem>
              <SelectItem value="views-asc">Least Views</SelectItem>
              <SelectItem value="comments-desc">Most Comments</SelectItem>
              <SelectItem value="engagement-desc">Highest Engagement</SelectItem>
              <SelectItem value="engagement-asc">Lowest Engagement</SelectItem>
            </SelectContent>
          </Select>

          {!isYouTube && !isTikTok && (
            <Select value={contentFilter} onValueChange={v => setContentFilter(v as ContentFilter)}>
              <SelectTrigger className="w-[140px]">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="video">Videos Only</SelectItem>
                <SelectItem value="image">Images Only</SelectItem>
              </SelectContent>
            </Select>
          )}

          <Select value={performanceFilter} onValueChange={v => setPerformanceFilter(v as PerformanceFilter)}>
            <SelectTrigger className="w-[160px]">
              <TrendingUp className="h-4 w-4 mr-2" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Performance</SelectItem>
              <SelectItem value="excellent">🚀 Top Performers</SelectItem>
              <SelectItem value="good">⭐ Great</SelectItem>
              <SelectItem value="average">Average</SelectItem>
              <SelectItem value="below-average">⚠ Below Average</SelectItem>
            </SelectContent>
          </Select>

          <Button
            variant="outline"
            size="icon"
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="shrink-0"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </Button>
        </div>

        {/* Advanced Filters */}
        {showAdvanced && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 border-2 border-foreground bg-muted">
            <div>
              <label className="text-sm font-bold text-foreground mb-1 flex items-center gap-1">
                <Heart className="w-3.5 h-3.5" /> Minimum Likes
              </label>
              <Input
                type="number"
                value={minLikes || ''}
                onChange={e => setMinLikes(Number(e.target.value) || 0)}
                placeholder="0"
              />
            </div>
            <div>
              <label className="text-sm font-bold text-foreground mb-1 flex items-center gap-1">
                <Eye className="w-3.5 h-3.5" /> Minimum Views
              </label>
              <Input
                type="number"
                value={minViews || ''}
                onChange={e => setMinViews(Number(e.target.value) || 0)}
                placeholder="0"
              />
            </div>
          </div>
        )}

        {/* Active Filters + Results Summary */}
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm text-muted-foreground">
              {displayPosts.length} of {processedPosts.length} posts
            </span>
            {activeFilters.map((f, i) => (
              <Badge key={i} variant="secondary" className="text-xs">{f}</Badge>
            ))}
            {activeFilters.length > 0 && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="h-6 px-2 text-xs">
                <X className="h-3 w-3 mr-1" /> Clear
              </Button>
            )}
          </div>
          {stats && (
            <div className="flex items-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><Heart className="w-3 h-3" /> Avg {formatNumber(stats.avgLikes)}</span>
              <span className="flex items-center gap-1"><Eye className="w-3 h-3" /> Avg {formatNumber(stats.avgViews)}</span>
            </div>
          )}
        </div>
      </Card>

      {/* Posts List */}
      <div className="space-y-2">
        {visiblePosts.map((post, idx) => {
          const postKey = post.id ?? post.post_id ?? `post-${idx}`;
          return (
          <Card
            key={postKey}
            className="border-2 border-foreground bg-card shadow-brutal-sm p-4 hover:bg-muted/50 transition-colors"
          >
            <div className="flex items-start gap-4">
              {/* Index + Type Icon */}
              <div className="flex flex-col items-center gap-1 shrink-0 pt-0.5">
                <span className="text-xs font-mono text-muted-foreground">#{idx + 1}</span>
                {post.isVideo ? (
                  <Video className="w-4 h-4 text-muted-foreground" />
                ) : (
                  <Image className="w-4 h-4 text-muted-foreground" />
                )}
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2 mb-1">
                  <p className="text-sm text-foreground line-clamp-2 font-medium">
                    {post.caption || <span className="text-muted-foreground italic">No caption</span>}
                  </p>
                  <Badge
                    variant="outline"
                    className={`shrink-0 text-[10px] px-1.5 py-0 ${perfColors[post.performance]}`}
                  >
                    {perfLabels[post.performance]}
                  </Badge>
                </div>

                <div className="flex items-center gap-4 mt-2 flex-wrap">
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Heart className="w-3.5 h-3.5 text-red-500" />
                    {formatNumber(post.likes)}
                  </span>
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <MessageCircle className="w-3.5 h-3.5 text-blue-500" />
                    {formatNumber(post.comments)}
                  </span>
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Eye className="w-3.5 h-3.5 text-green-600" />
                    {formatNumber(post.views)}
                  </span>
                  {post.dateObj && (
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Calendar className="w-3.5 h-3.5" />
                      {post.dateObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                  )}
                  {post.weekday && (
                    <span className="text-xs text-muted-foreground">{post.weekday}</span>
                  )}
                  {post.postUrl && (
                    <a
                      href={post.postUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-xs text-primary hover:underline"
                    >
                      <ExternalLink className="w-3 h-3" /> View
                    </a>
                  )}
                  {canTranscribe(post) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-6 px-2 text-xs gap-1 text-primary hover:underline"
                      disabled={transcribingPostId === post.id}
                      onClick={() => handleTranscribe(post)}
                    >
                      {transcribingPostId === post.id ? (
                        <>Transcribing…</>
                      ) : (
                        <>
                          <Mic className="w-3 h-3" /> Transcribe
                        </>
                      )}
                    </Button>
                  )}
                  {(post.transcript != null && (post.transcript as string).trim() !== '') && (
                    <Dialog open={transcriptOpenId === postKey} onOpenChange={(open) => setTranscriptOpenId(open ? postKey : null)}>
                      <DialogTrigger asChild>
                        <button
                          type="button"
                          className="flex items-center gap-1 text-xs text-primary hover:underline"
                        >
                          <FileText className="w-3 h-3" /> Transcript
                        </button>
                      </DialogTrigger>
                      <DialogContent className="border-2 border-foreground max-w-lg max-h-[80vh] flex flex-col">
                        <DialogHeader>
                          <DialogTitle className="text-sm">Transcript</DialogTitle>
                        </DialogHeader>
                        <div className="flex flex-col gap-2 flex-1 min-h-0">
                          <div className="flex-1 overflow-auto rounded border border-border bg-muted/30 p-3 text-sm text-foreground whitespace-pre-wrap">
                            {post.transcript as string}
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            className="border-2 border-foreground w-fit"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(post.transcript as string);
                                toast({ title: 'Copied', description: 'Transcript copied to clipboard.' });
                              } catch {
                                toast({ title: 'Copy failed', description: 'Could not copy to clipboard.', variant: 'destructive' });
                              }
                            }}
                          >
                            <Copy className="w-3.5 h-3.5 mr-1.5" /> Copy transcript
                          </Button>
                        </div>
                      </DialogContent>
                    </Dialog>
                  )}
                </div>
              </div>
            </div>
          </Card>
          );
        })}
      </div>

      {/* Load More */}
      {visibleCount < displayPosts.length && (
        <div className="flex justify-center">
          <Button
            variant="outline"
            onClick={() => setVisibleCount(prev => prev + 25)}
            className="border-2 border-foreground font-bold"
          >
            <ChevronDown className="w-4 h-4 mr-2" />
            Load More ({displayPosts.length - visibleCount} remaining)
          </Button>
        </div>
      )}
    </div>
  );
};
