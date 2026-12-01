import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { SidebarInset, SidebarTrigger } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { PageLoading } from '@/components/ui/loading';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Eye, Heart, MessageCircle, Play, TrendingUp, Keyboard, Download, FileText, Table, FileJson, ExternalLink, Copy, Bookmark, BookmarkCheck } from 'lucide-react';
import { HexagonIcon } from '@/components/ui/HexagonIcon';
import { InstagramEmbed } from '@/components/ui/InstagramEmbed';
import { YouTubeEmbed } from '@/components/ui/YouTubeEmbed';
import { TikTokEmbed } from '@/components/ui/TikTokEmbed';
import { PageHeader } from '@/components/layout/PageHeader';
import { useState, useMemo, useCallback, useEffect } from 'react';
import { useDebounce } from '@/hooks/useDebounce';
import { useClientFilteredAccountIds } from '@/hooks/useClientFilteredAccountIds';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useVirtualScroll } from '@/hooks/useVirtualScroll';
import { PostCard } from '@/components/top-posts/PostCard';
import { SearchAndFilters } from '@/components/top-posts/SearchAndFilters';
import { StatsVisualization } from '@/components/top-posts/StatsVisualization';
import { ExportActions } from '@/components/top-posts/ExportActions';
import { toast } from '@/hooks/use-toast';
import { formatNumber } from '@/utils/accountUtils';
import { exportToCSV, exportToPDF, exportToJSON, exportToTXT } from '@/utils/exportUtils';
import FloatingDecorations from '@/components/ui/floating-decorations';
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, DropdownMenuSeparator, DropdownMenuLabel } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useSelectedClientTag } from "@/contexts/SelectedClientTagContext";
const MAX_POSTS_LIMIT = 100;

const TopPosts = () => {
  const {
    user
  } = useAuth();
  const { filteredAccountIds: clientFilteredAccountIds } = useClientFilteredAccountIds();
  const { selectedClientTagId } = useSelectedClientTag();

  // Search and Filter State
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPlatforms, setSelectedPlatforms] = useState<string[]>([]);
  const [selectedAccounts, setSelectedAccounts] = useState<string[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [timePeriod, setTimePeriod] = useState<string>('all');
  const [customDateRange, setCustomDateRange] = useState<{
    from?: Date;
    to?: Date;
  }>({});
  const [minViews, setMinViews] = useState(0);
  const [minLikes, setMinLikes] = useState(0);
  const [contentTypes, setContentTypes] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState('views');
  const [sortOrder, setSortOrder] = useState('desc');
  const [postsLimit, setPostsLimit] = useState(10);
  const [shouldFetchPosts, setShouldFetchPosts] = useState(true);

  // UI State
  const [selectedPosts, setSelectedPosts] = useState<string[]>([]);
  const [starredPostIds, setStarredPostIds] = useState<string[]>([]);
  const [showPreview, setShowPreview] = useState(false);
  const [totalPostsCount, setTotalPostsCount] = useState(0);
  const [transcriptModalOpen, setTranscriptModalOpen] = useState(false);
  const [transcriptModalContent, setTranscriptModalContent] = useState('');
  const [transcriptModalTitle, setTranscriptModalTitle] = useState('');

  // Debounce search for performance
  const debouncedSearchTerm = useDebounce(searchTerm, 300);

  // Fetch user's accounts first - lightweight query
  const {
    data: accountsData,
    isLoading: accountsLoading
  } = useQuery({
    queryKey: ['user-accounts', user?.id],
    queryFn: async () => {
      if (!user?.id) return { accounts: [] };

      const { data: accounts, error: accountsError } = await supabase
        .from('v_account_summaries')
        .select('*')
        .eq('client_id', user.id);
        
      if (accountsError) {
        console.error('Error fetching social accounts:', accountsError);
        return { accounts: [] };
      }
      
      console.log('Found accounts:', accounts?.length || 0, 'for user:', user.id);
      return { accounts: accounts || [] };
    },
    enabled: !!user?.id
  });

  // Apply client tag filter
  const effectiveAccounts = clientFilteredAccountIds === null
    ? accountsData?.accounts ?? []
    : (accountsData?.accounts ?? []).filter((a) => clientFilteredAccountIds?.includes(a.account_id));

  // Fetch user's tags for filtering
  const {
    data: tagsData,
    isLoading: tagsLoading
  } = useQuery({
    queryKey: ['user-tags', user?.id],
    queryFn: async () => {
      if (!user?.id) return { tags: [] };

      const { data: tags, error: tagsError } = await supabase
        .from('tags')
        .select('*')
        .eq('user_id', user.id)
        .order('name');
        
      if (tagsError) {
        console.error('Error fetching tags:', tagsError);
        return { tags: [] };
      }
      
      return { tags: tags || [] };
    },
    enabled: !!user?.id
  });

  // Count total posts matching current filters - only when posts are loaded
  const {
    data: postsCountData,
    isLoading: countLoading,
    refetch: refetchCounts
  } = useQuery({
    queryKey: ['posts-count', user?.id, clientFilteredAccountIds, shouldFetchPosts],
    queryFn: async () => {
      if (!effectiveAccounts?.length || !shouldFetchPosts) return { totalCount: 0 };
      
      let userPlatformIds = effectiveAccounts.map(acc => acc.platform_user_id).filter(Boolean);
      if (userPlatformIds.length === 0) return { totalCount: 0 };

      // Filter by selected accounts
      if (selectedAccounts.length > 0) {
        userPlatformIds = userPlatformIds.filter(id => selectedAccounts.includes(id));
      }

      // Filter by selected tags
      if (selectedTags.length > 0) {
        const { data: taggedAccounts } = await supabase
          .from('account_tags')
          .select('account_id')
          .in('tag_id', selectedTags);
        
        if (taggedAccounts?.length > 0) {
          const taggedAccountIds = taggedAccounts.map(ta => ta.account_id);
          const { data: socialAccounts } = await supabase
            .from('social_accounts')
            .select('platform_user_id')
            .in('id', taggedAccountIds)
            .in('platform_user_id', userPlatformIds);
          
          if (socialAccounts?.length > 0) {
            userPlatformIds = socialAccounts.map(sa => sa.platform_user_id).filter(Boolean);
          } else {
            return { totalCount: 0 };
          }
        } else {
          return { totalCount: 0 };
        }
      }

      let totalCount = 0;
      const platforms = selectedPlatforms.length > 0 ? selectedPlatforms : ['instagram', 'youtube', 'tiktok'];
      
      // Build date filter
      let dateFilter = '';
      const now = new Date();
      let cutoffDate = new Date();
      
      switch (timePeriod) {
        case 'week':
          cutoffDate.setDate(now.getDate() - 7);
          break;
        case 'month':
          cutoffDate.setMonth(now.getMonth() - 1);
          break;
        case '3months':
          cutoffDate.setMonth(now.getMonth() - 3);
          break;
        case '6months':
          cutoffDate.setMonth(now.getMonth() - 6);
          break;
        case 'year':
          cutoffDate.setFullYear(now.getFullYear() - 1);
          break;
        case 'custom':
          if (customDateRange.from && customDateRange.to) {
            cutoffDate = customDateRange.from;
          }
          break;
        case 'all':
        default:
          cutoffDate = new Date(0);
          break;
      }

      // Count Instagram posts
      if (platforms.includes('instagram')) {
        let query = supabase
          .from('instagram_posts')
          .select('*', { count: 'exact', head: true })
          .in('platform_user_id', userPlatformIds);
          
        if (timePeriod !== 'all') {
          if (timePeriod === 'custom' && customDateRange.from && customDateRange.to) {
            query = query.gte('created_time', customDateRange.from.toISOString())
                        .lte('created_time', customDateRange.to.toISOString());
          } else {
            query = query.gte('created_time', cutoffDate.toISOString());
          }
        }
        
        if (minViews > 0) query = query.gte('views', minViews);
        if (minLikes > 0) query = query.gte('likes', minLikes);

        const { count } = await query;
        totalCount += count || 0;
      }

      // Count YouTube posts
      if (platforms.includes('youtube')) {
        let query = supabase
          .from('youtube_posts')
          .select('*', { count: 'exact', head: true })
          .in('platform_user_id', userPlatformIds);
          
        if (timePeriod !== 'all') {
          if (timePeriod === 'custom' && customDateRange.from && customDateRange.to) {
            query = query.gte('published_at', customDateRange.from.toISOString())
                        .lte('published_at', customDateRange.to.toISOString());
          } else {
            query = query.gte('published_at', cutoffDate.toISOString());
          }
        }
        
        if (minViews > 0) query = query.gte('views', minViews);
        if (minLikes > 0) query = query.gte('likes', minLikes);

        const { count } = await query;
        totalCount += count || 0;
      }

      // Count TikTok posts
      if (platforms.includes('tiktok')) {
        let query = supabase
          .from('tiktok_posts')
          .select('*', { count: 'exact', head: true })
          .in('platform_user_id', userPlatformIds);
          
        if (timePeriod !== 'all') {
          if (timePeriod === 'custom' && customDateRange.from && customDateRange.to) {
            query = query.gte('created_time', customDateRange.from.toISOString())
                        .lte('created_time', customDateRange.to.toISOString());
          } else {
            query = query.gte('created_time', cutoffDate.toISOString());
          }
        }
        
        if (minViews > 0) query = query.gte('views', minViews);
        if (minLikes > 0) query = query.gte('likes', minLikes);

        const { count } = await query;
        totalCount += count || 0;
      }

      console.log('Total posts matching filters:', totalCount);
      return { totalCount };
    },
    enabled: shouldFetchPosts && !!effectiveAccounts?.length
  });

  // Fetch filtered posts data ONLY when user requests it
  const {
    data: postsData,
    isLoading: postsLoading,
    refetch: refetchPosts
  } = useQuery({
    queryKey: ['filtered-posts', user?.id, clientFilteredAccountIds, shouldFetchPosts, postsLimit],
    queryFn: async () => {
      if (!effectiveAccounts?.length || !shouldFetchPosts) return { posts: [] };
      
      console.log('Fetching filtered posts with limit:', postsLimit);
      let userPlatformIds = effectiveAccounts.map(acc => acc.platform_user_id).filter(Boolean);
      if (userPlatformIds.length === 0) return { posts: [] };

      // Filter by selected accounts
      if (selectedAccounts.length > 0) {
        userPlatformIds = userPlatformIds.filter(id => selectedAccounts.includes(id));
      }

      // Filter by selected tags
      if (selectedTags.length > 0) {
        const { data: taggedAccounts } = await supabase
          .from('account_tags')
          .select('account_id')
          .in('tag_id', selectedTags);
        
        if (taggedAccounts?.length > 0) {
          const taggedAccountIds = taggedAccounts.map(ta => ta.account_id);
          const { data: socialAccounts } = await supabase
            .from('social_accounts')
            .select('platform_user_id')
            .in('id', taggedAccountIds)
            .in('platform_user_id', userPlatformIds);
          
          if (socialAccounts?.length > 0) {
            userPlatformIds = socialAccounts.map(sa => sa.platform_user_id).filter(Boolean);
          } else {
            return { posts: [] };
          }
        } else {
          return { posts: [] };
        }
      }

      const allPosts = [];
      const platforms = selectedPlatforms.length > 0 ? selectedPlatforms : ['instagram', 'youtube', 'tiktok'];
      const effectiveLimit = Math.min(postsLimit, MAX_POSTS_LIMIT);
      // Request effectiveLimit from each platform so we have enough after merge/sort (e.g. if only one platform has data we still get up to effectiveLimit)
      const perPlatformLimit = effectiveLimit;

      // Build date filter
      const now = new Date();
      let cutoffDate = new Date();
      
      switch (timePeriod) {
        case 'week':
          cutoffDate.setDate(now.getDate() - 7);
          break;
        case 'month':
          cutoffDate.setMonth(now.getMonth() - 1);
          break;
        case '3months':
          cutoffDate.setMonth(now.getMonth() - 3);
          break;
        case '6months':
          cutoffDate.setMonth(now.getMonth() - 6);
          break;
        case 'year':
          cutoffDate.setFullYear(now.getFullYear() - 1);
          break;
        case 'custom':
          if (customDateRange.from && customDateRange.to) {
            cutoffDate = customDateRange.from;
          }
          break;
        case 'all':
        default:
          cutoffDate = new Date(0);
          break;
      }

      // Fetch Instagram posts with server-side filtering
      if (platforms.includes('instagram')) {
        let query = supabase
          .from('instagram_posts')
          .select(`
            id, post_id, shortcode, platform_user_id, likes, comments, views, 
            engagement, created_time, caption, is_video_post, url, cdn_link, transcript
          `)
          .in('platform_user_id', userPlatformIds);
          
        if (timePeriod !== 'all') {
          if (timePeriod === 'custom' && customDateRange.from && customDateRange.to) {
            query = query.gte('created_time', customDateRange.from.toISOString())
                        .lte('created_time', customDateRange.to.toISOString());
          } else {
            query = query.gte('created_time', cutoffDate.toISOString());
          }
        }
        
        if (minViews > 0) query = query.gte('views', minViews);
        if (minLikes > 0) query = query.gte('likes', minLikes);
        
        query = query.order('views', { ascending: false }).limit(perPlatformLimit);

        const { data: instagramPosts, error } = await query;
        
        if (!error && instagramPosts) {
          console.log('Instagram posts fetched:', instagramPosts.length);
          instagramPosts.forEach(post => {
            const account = effectiveAccounts.find(acc => acc.platform_user_id === post.platform_user_id);
            allPosts.push({
              id: post.post_id || post.id,
              platform: 'instagram',
              platform_user_id: post.platform_user_id,
              account_username: account?.username || '',
              shortcode: post.shortcode,
              url: post.url || (post.shortcode ? `https://www.instagram.com/p/${post.shortcode}/` : '#'),
              likes: Math.max(0, Number(post.likes) || 0),
              comments: Math.max(0, Number(post.comments) || 0),
              views: Math.max(0, Number(post.views) || 0),
              engagement: Math.max(0, Number(post.engagement) || 0),
              created_at: new Date(post.created_time || Date.now()),
              created_time: new Date(post.created_time || Date.now()),
              caption: post.caption,
              is_video_post: post.is_video_post || false,
              instagram_post_id: post.id,
              cdn_link: post.cdn_link ?? null,
              transcript: post.transcript ?? null,
            });
          });
        }
      }

      // Fetch YouTube posts with server-side filtering
      if (platforms.includes('youtube')) {
        let query = supabase
          .from('youtube_posts')
          .select(`
            id, video_id, platform_user_id, likes, comments, views, 
            engagement, published_at, title, description, duration_seconds, is_short, url
          `)
          .in('platform_user_id', userPlatformIds);
          
        if (timePeriod !== 'all') {
          if (timePeriod === 'custom' && customDateRange.from && customDateRange.to) {
            query = query.gte('published_at', customDateRange.from.toISOString())
                        .lte('published_at', customDateRange.to.toISOString());
          } else {
            query = query.gte('published_at', cutoffDate.toISOString());
          }
        }
        
        if (minViews > 0) query = query.gte('views', minViews);
        if (minLikes > 0) query = query.gte('likes', minLikes);
        
        query = query.order('views', { ascending: false }).limit(perPlatformLimit);

        const { data: youtubePosts, error } = await query;
        
        if (!error && youtubePosts) {
          console.log('YouTube posts fetched:', youtubePosts.length);
          youtubePosts.forEach(post => {
            const account = effectiveAccounts.find(acc => acc.platform_user_id === post.platform_user_id);
            allPosts.push({
              id: post.video_id || post.id,
              platform: 'youtube',
              platform_user_id: post.platform_user_id,
              account_username: account?.username || '',
              video_id: post.video_id,
              url: post.url || (post.video_id ? `https://www.youtube.com/watch?v=${post.video_id}` : '#'),
              likes: Math.max(0, Number(post.likes) || 0),
              comments: Math.max(0, Number(post.comments) || 0),
              views: Math.max(0, Number(post.views) || 0),
              engagement: Math.max(0, Number(post.engagement) || 0),
              created_at: new Date(post.published_at || Date.now()),
              published_at: new Date(post.published_at || Date.now()),
              title: post.title,
              description: post.description,
              caption: post.description || post.title,
              duration_seconds: Math.max(0, Number(post.duration_seconds) || 0),
              is_short: post.is_short || false
            });
          });
        }
      }

      // Fetch TikTok posts with server-side filtering
      if (platforms.includes('tiktok')) {
        let query = supabase
          .from('tiktok_posts')
          .select(`
            id, post_id, platform_user_id, likes, comments, shares, views, 
            engagement, created_time, description, duration_seconds, url
          `)
          .in('platform_user_id', userPlatformIds);
          
        if (timePeriod !== 'all') {
          if (timePeriod === 'custom' && customDateRange.from && customDateRange.to) {
            query = query.gte('created_time', customDateRange.from.toISOString())
                        .lte('created_time', customDateRange.to.toISOString());
          } else {
            query = query.gte('created_time', cutoffDate.toISOString());
          }
        }
        
        if (minViews > 0) query = query.gte('views', minViews);
        if (minLikes > 0) query = query.gte('likes', minLikes);
        
        query = query.order('views', { ascending: false }).limit(perPlatformLimit);

        const { data: tiktokPosts, error } = await query;
        
        if (!error && tiktokPosts) {
          console.log('TikTok posts fetched:', tiktokPosts.length);
          tiktokPosts.forEach(post => {
            const account = effectiveAccounts.find(acc => acc.platform_user_id === post.platform_user_id);
            allPosts.push({
              id: post.post_id || post.id,
              platform: 'tiktok',
              platform_user_id: post.platform_user_id,
              account_username: account?.username || '',
              post_id: post.post_id,
              url: post.url || `https://www.tiktok.com/@${account?.username}/video/${post.post_id}`,
              likes: Math.max(0, Number(post.likes) || 0),
              comments: Math.max(0, Number(post.comments) || 0),
              shares: Math.max(0, Number(post.shares) || 0),
              views: Math.max(0, Number(post.views) || 0),
              engagement: Math.max(0, Number(post.engagement) || 0),
              created_at: new Date(post.created_time || Date.now()),
              created_time: new Date(post.created_time || Date.now()),
              description: post.description,
              caption: post.description,
              duration_seconds: Math.max(0, Number(post.duration_seconds) || 0)
            });
          });
        }
      }

      // Apply client-side search filter if needed
      let filteredPosts = allPosts;
      if (searchTerm) {
        const searchLower = searchTerm.toLowerCase();
        filteredPosts = allPosts.filter(post => {
          const titleMatch = post.title?.toLowerCase().includes(searchLower);
          const captionMatch = post.caption?.toLowerCase().includes(searchLower);
          const usernameMatch = post.account_username?.toLowerCase().includes(searchLower);
          return titleMatch || captionMatch || usernameMatch;
        });
      }

      // Apply content type filter
      if (contentTypes.length > 0) {
        filteredPosts = filteredPosts.filter(post => {
          const isVideo = post.is_video_post || post.duration_seconds > 0;
          const isShort = post.is_short || (post.duration_seconds > 0 && post.duration_seconds <= 60);
          
          if (contentTypes.includes('video') && !isVideo) return false;
          if (contentTypes.includes('image') && isVideo) return false;
          if (contentTypes.includes('short') && !isShort) return false;
          if (contentTypes.includes('long') && (isShort || !isVideo)) return false;
          return true;
        });
      }

      // Sort posts
      filteredPosts.sort((a, b) => {
        let aValue, bValue;
        switch (sortBy) {
          case 'views':
            aValue = Number(a.views) || 0;
            bValue = Number(b.views) || 0;
            break;
          case 'likes':
            aValue = Number(a.likes) || 0;
            bValue = Number(b.likes) || 0;
            break;
          case 'comments':
            aValue = Number(a.comments) || 0;
            bValue = Number(b.comments) || 0;
            break;
          case 'engagement':
            aValue = Number(a.engagement) || 0;
            bValue = Number(b.engagement) || 0;
            break;
          case 'date':
            aValue = new Date(a.created_at || a.created_time || a.published_at).getTime();
            bValue = new Date(b.created_at || b.created_time || b.published_at).getTime();
            break;
          default:
            aValue = Number(a.views) || 0;
            bValue = Number(b.views) || 0;
        }
        return sortOrder === 'desc' ? bValue - aValue : aValue - bValue;
      });

      const postsToReturn = filteredPosts.slice(0, effectiveLimit);
      console.log('Total filtered posts found:', filteredPosts.length, 'returning:', postsToReturn.length);
      return { posts: postsToReturn };
    },
    enabled: shouldFetchPosts && !!effectiveAccounts?.length
  });

  const isLoading = accountsLoading || countLoading || postsLoading;
    useKeyboardShortcuts([{
      key: 'f',
      ctrlKey: true,
      action: () => {
        const searchInput = document.querySelector('input[placeholder*="Search"]') as HTMLInputElement;
        searchInput?.focus();
      },
      description: 'Focus search'
    }, {
      key: 'a',
      ctrlKey: true,
      action: () => {
        if (selectedPosts.length === (filteredPostsData.posts?.length || 0)) {
          setSelectedPosts([]);
        } else {
          setSelectedPosts(filteredPostsData.posts?.map(p => p.id) || []);
        }
      },
      description: 'Select all'
    }, {
      key: 'e',
      ctrlKey: true,
      action: () => {
        if ((filteredPostsData.posts?.length || 0) > 0) {
          const event = new CustomEvent('export-csv');
          document.dispatchEvent(event);
        }
      },
      description: 'Export to CSV'
    }]);

  const starredQuery = useQuery({
    queryKey: ["starred-posts", user?.id, selectedClientTagId, "content_intel"],
    queryFn: async () => {
      if (!user?.id || !selectedClientTagId) return { ids: [] as string[] };
      const { data, error } = await supabase
        .from("starred_posts")
        .select("source_post_id")
        .eq("client_tag_id", selectedClientTagId)
        .eq("source", "content_intel");
      if (error) throw error;
      return { ids: (data ?? []).map((r: any) => String(r.source_post_id)) };
    },
    enabled: !!user?.id && !!selectedClientTagId,
  });

  useEffect(() => {
    setStarredPostIds(starredQuery.data?.ids ?? []);
  }, [starredQuery.data?.ids]);

  // Enhanced filter and search logic
  const filteredPostsData = useMemo(() => {
    if (!postsData?.posts) {
      return {
        posts: [],
        stats: {
          totalViews: 0,
          avgViews: 0,
          avgLikes: 0,
          avgComments: 0
        },
        totalFilteredPosts: 0,
        totalAllPosts: postsCountData?.totalCount || 0,
        hasMore: false
      };
    }

    const posts = postsData.posts;
    
    // Calculate stats with safe numeric parsing
    const safeNumber = (val: any) => {
      const num = Number(val);
      return isFinite(num) && !isNaN(num) ? Math.max(0, num) : 0;
    };
    const totalViews = posts.reduce((sum, post) => sum + safeNumber(post.views), 0);
    const totalLikes = posts.reduce((sum, post) => sum + safeNumber(post.likes), 0);
    const totalComments = posts.reduce((sum, post) => sum + safeNumber(post.comments), 0);
    const postsCount = posts.length;
    const stats = {
      totalViews: safeNumber(totalViews),
      avgViews: postsCount > 0 ? Math.round(safeNumber(totalViews / postsCount)) : 0,
      avgLikes: postsCount > 0 ? Math.round(safeNumber(totalLikes / postsCount)) : 0,
      avgComments: postsCount > 0 ? Math.round(safeNumber(totalComments / postsCount)) : 0
    };
    
    console.log('Filtered posts:', posts.length, 'of', postsCountData?.totalCount || 0, 'total');
    return {
      posts: posts,
      stats,
      totalFilteredPosts: posts.length,
      totalAllPosts: postsCountData?.totalCount || 0,
      hasMore: false
    };
  }, [postsData, postsCountData]);

  // Handler functions
  const handlePostSelect = useCallback((postId: string) => {
    setSelectedPosts(prev => prev.includes(postId) ? prev.filter(id => id !== postId) : [...prev, postId]);
  }, []);
  const handleSelectAll = useCallback(() => {
    setSelectedPosts(filteredPostsData.posts.map(p => p.id));
  }, [filteredPostsData.posts]);
  const handleClearSelection = useCallback(() => {
    setSelectedPosts([]);
  }, []);
  const handleStar = useCallback(
    async (postId: string) => {
      if (!user?.id) return;
      if (!selectedClientTagId) {
        toast({
          title: "Select a client first",
          description: "Starred posts are saved per client. Pick a client in the sidebar, then try again.",
          variant: "default",
        });
        return;
      }

      const isStarred = starredPostIds.includes(postId);
      if (isStarred) {
        const { error } = await supabase
          .from("starred_posts")
          .delete()
          .eq("client_tag_id", selectedClientTagId)
          .eq("source", "content_intel")
          .eq("source_post_id", postId);
        if (error) {
          toast({ title: "Could not unstar", description: error.message, variant: "destructive" });
          return;
        }
        setStarredPostIds((prev) => prev.filter((id) => id !== postId));
        toast({ title: "Unstarred", description: "Removed from Starred posts." });
      } else {
        const post = (filteredPostsData.posts ?? []).find((p: any) => String(p.id) === String(postId));
        const { error } = await supabase.from("starred_posts").insert({
          client_tag_id: selectedClientTagId,
          source: "content_intel",
          source_post_id: postId,
          platform: post?.platform ?? null,
          url: post?.url ?? null,
          title: post?.title ?? null,
          preview: post?.caption ?? post?.title ?? null,
          metadata: post
            ? {
                account_username: post.account_username ?? null,
                account_id: post.account_id ?? null,
                code: post.code ?? null,
                created_at: post.created_at ?? null,
                likes: post.likes ?? 0,
                comments: post.comments ?? 0,
                views: post.views ?? 0,
                engagement_rate: post.engagement_rate ?? null,
              }
            : {},
        } as any);
        if (error) {
          toast({ title: "Could not star", description: error.message, variant: "destructive" });
          return;
        }
        setStarredPostIds((prev) => (prev.includes(postId) ? prev : [...prev, postId]));
        toast({ title: "Starred", description: "Saved to Starred posts for this client." });
      }
    },
    [user?.id, selectedClientTagId, starredPostIds, filteredPostsData.posts],
  );

  const handleLoadPosts = useCallback(() => {
    setShouldFetchPosts(true);
    refetchCounts();
    refetchPosts();
  }, [refetchPosts, refetchCounts]);

  const handleLoadMore = useCallback(() => {
    // Not needed anymore since we fetch exact amount
  }, []);

  const handleLoadAll = useCallback(() => {
    // Not needed anymore since we fetch exact amount  
  }, []);
  
  const handleClearAllFilters = useCallback(() => {
    setSearchTerm('');
    setSelectedPlatforms([]);
    setSelectedAccounts([]);
    setSelectedTags([]);
    setTimePeriod('all');
    setCustomDateRange({});
    setMinViews(0);
    setMinLikes(0);
    setContentTypes([]);
    setSortBy('views');
    setSortOrder('desc');
    setPostsLimit(100);
    setShouldFetchPosts(false);
  }, []);

  // Toggle handlers for filters
  const handlePlatformToggle = useCallback((platform: string) => {
    setSelectedPlatforms(prev => prev.includes(platform) ? prev.filter(p => p !== platform) : [...prev, platform]);
  }, []);
  const handleAccountToggle = useCallback((accountId: string) => {
    setSelectedAccounts(prev => prev.includes(accountId) ? prev.filter(id => id !== accountId) : [...prev, accountId]);
  }, []);
  const handleTagToggle = useCallback((tagId: string) => {
    setSelectedTags(prev => prev.includes(tagId) ? prev.filter(id => id !== tagId) : [...prev, tagId]);
  }, []);
  const handleContentTypeToggle = useCallback((type: string) => {
    setContentTypes(prev => prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]);
  }, []);

  // Header export handler
  const handleHeaderExport = useCallback((format: 'csv' | 'pdf' | 'json' | 'txt') => {
    const postsToExport = filteredPostsData.posts || [];
    if (postsToExport.length === 0) {
      toast({
        title: "No posts to export",
        description: "Load some posts first to export them.",
        variant: "default"
      });
      return;
    }

    const filename = `top-posts-${new Date().toISOString().split('T')[0]}`;

    try {
      switch (format) {
        case 'csv':
          exportToCSV(postsToExport, filename);
          break;
        case 'pdf':
          exportToPDF(postsToExport, filteredPostsData.stats, filename);
          break;
        case 'json':
          exportToJSON(postsToExport, filename);
          break;
        case 'txt':
          exportToTXT(postsToExport, filename);
          break;
      }
      toast({
        title: "Export Successful",
        description: `Exported ${postsToExport.length} posts to ${format.toUpperCase()}`,
      });
    } catch (error) {
      toast({
        title: "Export Failed",
        description: "There was an error exporting your data.",
        variant: "destructive"
      });
    }
  }, [filteredPostsData.posts, filteredPostsData.stats]);

  // Virtual scrolling for performance with large datasets
  const {
    visibleItems,
    totalHeight,
    handleScroll
  } = useVirtualScroll({
    items: filteredPostsData.posts,
    itemHeight: 280,
    // Approximate height of each post card
    containerHeight: 600,
    overscan: 3
  });
  if (isLoading) {
    return (
        <div className="min-h-screen flex w-full crypto-grid">
          <AppSidebar />
          <SidebarInset>
            <PageLoading message="Loading top posts..." />
          </SidebarInset>
        </div>
    );
  }

  const {
    posts = [],
    stats,
    totalFilteredPosts = 0,
    hasMore = false
  } = filteredPostsData;
  const {
    accounts = []
  } = accountsData || {};

  // Debug information for troubleshooting
  const debugInfo = {
    userAuthenticated: !!user?.id,
    userId: user?.id,
    accountsCount: effectiveAccounts?.length || 0,
    instagramAccountsCount: effectiveAccounts?.filter(acc => acc.platform === 'instagram').length || 0,
    totalPostsCount: posts?.length || 0,
    instagramPostsCount: posts?.filter(p => p.platform === 'instagram').length || 0
  };
  console.log('TopPosts Debug Info:', debugInfo);
  return (
    <>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar />
        <SidebarInset>
          <FloatingDecorations shapes={[
            { emoji: '🏆', size: 36, x: '92%', y: '12%', rotate: 10, delay: 0 },
            { emoji: '📊', size: 28, x: '88%', y: '55%', rotate: -15, delay: 0.5 },
            { emoji: '🔥', size: 30, x: '5%', y: '40%', rotate: 8, delay: 1 },
            { emoji: '💎', size: 24, x: '10%', y: '75%', rotate: -20, delay: 1.5 },
          ]} opacity={0.12} />
          <PageHeader 
            title="Performance Analytics" 
            description="Advanced content performance analysis with filtering and insights"
            icon={TrendingUp} 
            badge={`${totalFilteredPosts} POSTS`} 
            variant="sticky"
            actions={
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!posts || posts.length === 0}
                    className="border-2 border-foreground shadow-brutal-sm hover:-translate-y-0.5 transition-all"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Export
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="bg-background border-border z-50">
                  <DropdownMenuLabel>Export Options</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <button
                    onClick={() => handleHeaderExport('csv')}
                    className="flex items-center gap-2 w-full px-3 py-2 text-sm text-foreground hover:bg-accent"
                  >
                    <Table className="w-4 h-4" />
                    Export as CSV
                  </button>
                  <button
                    onClick={() => handleHeaderExport('pdf')}
                    className="flex items-center gap-2 w-full px-3 py-2 text-sm text-foreground hover:bg-accent"
                  >
                    <FileText className="w-4 h-4" />
                    Generate PDF Report
                  </button>
                  <button
                    onClick={() => handleHeaderExport('json')}
                    className="flex items-center gap-2 w-full px-3 py-2 text-sm text-foreground hover:bg-accent"
                  >
                    <FileJson className="w-4 h-4" />
                    Export as JSON
                  </button>
                  <button
                    onClick={() => handleHeaderExport('txt')}
                    className="flex items-center gap-2 w-full px-3 py-2 text-sm text-foreground hover:bg-accent"
                  >
                    <FileText className="w-4 h-4" />
                    Export as TXT
                  </button>
                </DropdownMenuContent>
              </DropdownMenu>
            }
          />

          <div className="flex-1 p-6 overflow-hidden">
            {/* Debug Information (shown in development) */}
            {process.env.NODE_ENV === 'development'}

            {/* No data messages - only show relevant ones and only after load attempts */}
            {!debugInfo.userAuthenticated && <Card className="border-2 border-destructive bg-destructive/5 mb-4">
                <CardContent className="p-6 text-center">
                  <h3 className="text-lg font-medium text-destructive mb-2">Authentication Required</h3>
                  <p className="text-muted-foreground">Please log in to view your top posts.</p>
                </CardContent>
              </Card>}

            {debugInfo.userAuthenticated && debugInfo.accountsCount === 0 && <Card className="border-2 border-foreground shadow-brutal-sm mb-4">
                <CardContent className="p-6 text-center">
                  <h3 className="text-lg font-medium mb-2">No Social Accounts Found</h3>
                  <p className="text-muted-foreground mb-4">Add some social media accounts to see your top posts here.</p>
                  <Button asChild>
                    <a href="/dashboard">Add Accounts</a>
                  </Button>
                </CardContent>
              </Card>}

            {shouldFetchPosts && debugInfo.userAuthenticated && debugInfo.accountsCount > 0 && debugInfo.totalPostsCount === 0 && <Card className="border-2 border-primary bg-primary/5 mb-4">
                <CardContent className="p-6 text-center">
                  <h3 className="text-lg font-medium mb-2">No Posts Found</h3>
                  <p className="text-muted-foreground mb-4">No posts match your current filters. Try adjusting your search criteria or check back later.</p>
                  <Button variant="outline" onClick={handleClearAllFilters} className="border-2 border-foreground">
                    Clear Filters
                  </Button>
                </CardContent>
              </Card>}
            {/* Search and Advanced Filters */}
            <SearchAndFilters 
              searchTerm={searchTerm} 
              setSearchTerm={setSearchTerm}
              selectedPlatforms={selectedPlatforms} 
              onPlatformToggle={handlePlatformToggle} 
              selectedAccounts={selectedAccounts} 
              onAccountToggle={handleAccountToggle} 
              selectedTags={selectedTags}
              onTagToggle={handleTagToggle}
              tags={tagsData?.tags || []}
              timePeriod={timePeriod} 
              onTimePeriodChange={setTimePeriod} 
              customDateRange={customDateRange} 
              setCustomDateRange={setCustomDateRange} 
              minViews={minViews} 
              setMinViews={setMinViews} 
              minLikes={minLikes} 
              setMinLikes={setMinLikes} 
              contentTypes={contentTypes} 
              setContentTypes={setContentTypes} 
              sortBy={sortBy} 
              sortOrder={sortOrder} 
              accounts={effectiveAccounts || []}
              postsLimit={postsLimit}
              totalMatchingPosts={filteredPostsData.totalFilteredPosts || 0}
              currentlyShowing={filteredPostsData.posts.length}
              isLoading={isLoading}
              onSortChange={(sortBy, sortOrder) => {
                setSortBy(sortBy);
                setSortOrder(sortOrder);
              }}
              onPostsLimitChange={(value) => setPostsLimit(Math.min(value, MAX_POSTS_LIMIT))}
              onLoadPosts={handleLoadPosts}
              onClearAllFilters={handleClearAllFilters}
              hasLoadedPosts={filteredPostsData.posts.length > 0}
            />

            {stats && <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <Card className="border border-border/40 shadow-sm bg-card">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-sm bg-primary/10">
                        <Eye className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xl font-bold">{formatNumber(stats.totalViews)}</div>
                        <div className="text-xs text-muted-foreground">Total Views</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border border-border/40 shadow-sm bg-card">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-sm bg-primary/10">
                        <Play className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xl font-bold">{formatNumber(stats.avgViews)}</div>
                        <div className="text-xs text-muted-foreground">Avg Views/Post</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border border-border/40 shadow-sm bg-card">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-sm bg-primary/10">
                        <Heart className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xl font-bold">{formatNumber(stats.avgLikes)}</div>
                        <div className="text-xs text-muted-foreground">Avg Likes/Post</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="border border-border/40 shadow-sm bg-card">
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-sm bg-primary/10">
                        <MessageCircle className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xl font-bold">{formatNumber(stats.avgComments)}</div>
                        <div className="text-xs text-muted-foreground">Avg Comments/Post</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>}

            <div className="mb-6">
              <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-primary" />
                Top Performing Posts
                <span className="text-sm text-muted-foreground font-normal">
                  ({posts.length} posts found)
                </span>
              </h2>
              
              {posts.length === 0 ? <div className="text-center py-12">
                  <div className="border-2 border-foreground p-8 shadow-brutal-sm max-w-md mx-auto bg-card">
                    <TrendingUp className="h-10 w-10 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-bold mb-2">No posts found</h3>
                    <p className="text-muted-foreground">
                      Try adjusting your filters or check if the selected accounts have posts in the chosen time period.
                    </p>
                  </div>
                </div> : <div className="border-2 border-foreground shadow-brutal-sm bg-card p-4">
                  <ScrollArea className="h-[600px]">
                    <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4 pr-4">
                      {posts.map((post: any, index: number) => <div key={`${post.account_id}-${post.code || index}`} className="border-2 border-foreground bg-card shadow-brutal-sm hover:-translate-y-0.5 transition-all overflow-hidden">
                          {/* Post Header */}
                          <div className="p-3 border-b-2 border-foreground">
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <div className="w-6 h-6 bg-primary border-2 border-foreground flex items-center justify-center">
                                  <span className="text-primary-foreground font-bold text-xs">#{index + 1}</span>
                                </div>
                                <span className="font-medium text-sm">
                                  {post.account_username || 'Unknown'}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-8 w-8 p-0 border-2 border-foreground"
                                  onClick={() => handleStar(String(post.id))}
                                  aria-label={starredPostIds.includes(String(post.id)) ? "Unstar post" : "Star post"}
                                >
                                  {starredPostIds.includes(String(post.id)) ? (
                                    <BookmarkCheck className="w-4 h-4" />
                                  ) : (
                                    <Bookmark className="w-4 h-4" />
                                  )}
                                </Button>
                                {post.url && post.url !== '#' && (
                                  <Button variant="outline" size="sm" asChild className="h-8 text-xs">
                                    <a href={post.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1">
                                      <ExternalLink className="w-3 h-3" />
                                      Go to post
                                    </a>
                                  </Button>
                                )}
                              </div>
                            </div>

                            {/* Caption */}
                            {(post.caption || post.title || post.description) && (
                              <p className="text-sm text-muted-foreground line-clamp-3 mb-2">
                                {post.caption || post.title || post.description}
                              </p>
                            )}
                            
                            {/* Post Stats Row */}
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                              <div className="flex items-center gap-1">
                                <Heart className="w-3 h-3" />
                                <span>{formatNumber(post.likes || 0)}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <MessageCircle className="w-3 h-3" />
                                <span>{formatNumber(post.comments || 0)}</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <Eye className="w-3 h-3" />
                                <span>{formatNumber(post.views || 0)}</span>
                              </div>
                            </div>
                          </div>

                            {/* Embedded Post */}
                            <div className="h-96">
                              {post.platform === 'youtube' ? <YouTubeEmbed url={post.url} className="w-full h-full" /> : post.platform === 'tiktok' ? <TikTokEmbed url={post.url} className="w-full h-full" /> : <InstagramEmbed url={post.url} className="w-full h-full" />}
                            </div>

                            {/* Show transcript (when available) */}
                            {post.transcript && (
                              <div className="p-3 border-t border-foreground/20">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="w-full border-2 border-foreground"
                                  onClick={() => {
                                    setTranscriptModalContent(typeof post.transcript === 'string' ? post.transcript : String(post.transcript));
                                    setTranscriptModalTitle(`Transcript · @${post.account_username || 'post'}`);
                                    setTranscriptModalOpen(true);
                                  }}
                                >
                                  <FileText className="w-3 h-3 mr-2" />
                                  Show transcript
                                </Button>
                              </div>
                            )}

                          {/* Post Footer */}
                          <div className="p-3 border-t-2 border-foreground bg-muted">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                              <span>{post.weekday}</span>
                            </div>
                          </div>
                        </div>)}
                    </div>
                  </ScrollArea>
                </div>}
            </div>
          </div>
        </SidebarInset>
      </div>

      <Dialog open={transcriptModalOpen} onOpenChange={setTranscriptModalOpen}>
        <DialogContent className="max-w-lg max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>{transcriptModalTitle}</DialogTitle>
          </DialogHeader>
          <ScrollArea className="flex-1 min-h-0 rounded-md border border-border p-3 text-sm text-muted-foreground whitespace-pre-wrap">
            {transcriptModalContent}
          </ScrollArea>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              className="border-2 border-foreground"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(transcriptModalContent);
                  toast({ title: 'Copied', description: 'Transcript copied to clipboard.' });
                } catch {
                  toast({ title: 'Copy failed', description: 'Could not copy to clipboard.', variant: 'destructive' });
                }
              }}
            >
              <Copy className="w-4 h-4 mr-2" />
              Copy
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};
export default TopPosts;