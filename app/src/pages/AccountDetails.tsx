import { useState, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { calculateEngagementRate, formatNumber } from '@/utils/accountUtils';
import { AccountData } from '@/types/accountTypes';
import { SidebarInset } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { PageLoading } from '@/components/ui/loading';
import { AccountHeader } from '@/components/account-details/AccountHeader';
import { OverviewTab } from '@/components/account-details/OverviewTab';
import { EngagementTab } from '@/components/account-details/EngagementTab';
import { ContentTab } from '@/components/account-details/ContentTab';
import { AIInsightsTab } from '@/components/account-details/AIInsightsTab';
import { PostGrid } from '@/components/account-details/PostGrid';
import { PostsTab } from '@/components/account-details/PostsTab';
import { TabNavigation } from '@/components/account-details/TabNavigation';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from '@/hooks/use-toast';
import jsPDF from 'jspdf';

const AccountDetails = () => {
  const { accountId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [selectedDateRange, setSelectedDateRange] = useState('All Time');
  const [selectedMetric, setSelectedMetric] = useState('followers');
  const [selectedTab, setSelectedTab] = useState('overview');
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState(user?.email || '');
  const [sendingEmail, setSendingEmail] = useState(false);
  const getDateCutoff = (): Date | null => {
    if (selectedDateRange === 'All Time') return null;
    const now = new Date();
    const cutoff = new Date();
    
    switch (selectedDateRange) {
      case 'Last 7 Days':
        cutoff.setDate(now.getDate() - 7);
        break;
      case 'Last 30 Days':
        cutoff.setDate(now.getDate() - 30);
        break;
      case 'Last 90 Days':
        cutoff.setDate(now.getDate() - 90);
        break;
      default:
        cutoff.setDate(now.getDate() - 30);
    }
    
    return cutoff;
  };

  // Fetch account details
  const { data: account, isLoading: accountLoading, error: accountError } = useQuery({
    queryKey: ['account-details', accountId],
    queryFn: async () => {
      console.log('Fetching account details for:', accountId, 'user:', user?.id);
      
      const { data: socialAccount, error: socialError } = await supabase
        .from('social_accounts')
        .select('*')
        .eq('id', accountId)
        .eq('client_id', user?.id)
        .maybeSingle();

      if (socialError) {
        console.error('Error fetching social account:', socialError);
        throw socialError;
      }

      if (!socialAccount) {
        console.log('No social account found for id:', accountId);
        return null;
      }

      console.log('Found social account:', socialAccount);

      if (socialAccount?.platform_user_id) {
        if (socialAccount.platform === 'instagram') {
          // Get the most recent Instagram data for this platform_user_id
          const { data: instagramData, error: instagramError } = await supabase
            .from('instagram_account_data')
            .select('*')
            .eq('platform_user_id', socialAccount.platform_user_id)
            .order('updated_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          if (instagramError) {
            console.error('Error fetching Instagram data:', instagramError);
            throw instagramError;
          }

          console.log('Found Instagram data:', instagramData);

          return {
            ...socialAccount,
            instagramData,
            youtubeData: null,
            tiktokData: null
          } as AccountData;
        } else if (socialAccount.platform === 'youtube') {
          // Get the most recent YouTube data for this platform_user_id
          const { data: youtubeData, error: youtubeError } = await supabase
            .from('youtube_account_data')
            .select('*')
            .eq('platform_user_id', socialAccount.platform_user_id)
            .order('updated_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          if (youtubeError) {
            console.error('Error fetching YouTube data:', youtubeError);
            throw youtubeError;
          }

          console.log('Found YouTube data:', youtubeData);

          return {
            ...socialAccount,
            instagramData: null,
            youtubeData,
            tiktokData: null
          } as AccountData;
        } else if (socialAccount.platform === 'tiktok') {
          // Get the most recent TikTok data for this platform_user_id
          const { data: tiktokData, error: tiktokError } = await supabase
            .from('tiktok_account_data')
            .select('*')
            .eq('platform_user_id', socialAccount.platform_user_id)
            .order('updated_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          if (tiktokError) {
            console.error('Error fetching TikTok data:', tiktokError);
            throw tiktokError;
          }

          console.log('Found TikTok data:', tiktokData);
          console.log('TikTok follower_count:', tiktokData?.follower_count);

          return {
            ...socialAccount,
            instagramData: null,
            youtubeData: null,
            tiktokData
          } as AccountData;
        }
      }

      return { ...socialAccount, instagramData: null, youtubeData: null, tiktokData: null } as AccountData;
    },
    enabled: !!accountId && !!user?.id,
  });

  // Fetch historical data for charts - get all data points for this platform_user_id and filter by date range
  const { data: historicalData } = useQuery({
    queryKey: ['historical-data', accountId, selectedDateRange],
    queryFn: async () => {
      if (!account?.platform_user_id) {
        console.log('No platform_user_id available for historical data');
        return [];
      }
      
      console.log('Fetching historical data for platform_user_id:', account.platform_user_id, 'date range:', selectedDateRange);
      
      const dateCutoff = getDateCutoff();
      
      if (account.platform === 'youtube') {
        let query = supabase
          .from('youtube_account_data')
          .select('subscriber_count, total_posts, total_views, total_comments, total_likes, created_at, updated_at')
          .eq('platform_user_id', account.platform_user_id);
        if (dateCutoff) query = query.gte('created_at', dateCutoff.toISOString());
        const { data, error } = await query.order('created_at', { ascending: true });

        if (error) {
          console.error('Error fetching YouTube historical data:', error);
          throw error;
        }
        
        console.log('YouTube historical data fetched:', data?.length, 'records for date range:', selectedDateRange);
        return data || [];
      } else if (account.platform === 'tiktok') {
        let query = supabase
          .from('tiktok_account_data')
          .select('follower_count, total_posts, total_views, total_comments, total_likes, created_at, updated_at')
          .eq('platform_user_id', account.platform_user_id);
        if (dateCutoff) query = query.gte('created_at', dateCutoff.toISOString());
        const { data, error } = await query.order('created_at', { ascending: true });

        if (error) {
          console.error('Error fetching TikTok historical data:', error);
          throw error;
        }
        
        console.log('TikTok historical data fetched:', data?.length, 'records for date range:', selectedDateRange);
        return data || [];
      } else {
        let query = supabase
          .from('instagram_account_data')
          .select('followers_count, total_posts, posts_count, total_views, total_comments, total_likes, created_at, updated_at')
          .eq('platform_user_id', account.platform_user_id);
        if (dateCutoff) query = query.gte('created_at', dateCutoff.toISOString());
        const { data, error } = await query.order('created_at', { ascending: true });

        if (error) {
          console.error('Error fetching Instagram historical data:', error);
          throw error;
        }
        
        console.log('Instagram historical data fetched:', data?.length, 'records for date range:', selectedDateRange);
        return data || [];
      }
    },
    enabled: !!account?.platform_user_id,
  });

  // Fetch posts filtered by date range to recompute all stats
  const { data: filteredPosts } = useQuery({
    queryKey: ['filtered-posts', accountId, selectedDateRange],
    queryFn: async () => {
      if (!account?.platform_user_id) return [];
      const dateCutoff = getDateCutoff();
      
      if (account.platform === 'youtube') {
        let query = supabase.from('youtube_posts').select('*').eq('platform_user_id', account.platform_user_id);
        if (dateCutoff) query = query.gte('published_at', dateCutoff.toISOString());
        const { data } = await query.order('published_at', { ascending: false });
        return data || [];
      } else if (account.platform === 'tiktok') {
        let query = supabase.from('tiktok_posts').select('*').eq('platform_user_id', account.platform_user_id);
        if (dateCutoff) query = query.gte('created_time', dateCutoff.toISOString());
        const { data } = await query.order('created_time', { ascending: false });
        return data || [];
      } else {
        let query = supabase.from('instagram_posts').select('*').eq('platform_user_id', account.platform_user_id);
        if (dateCutoff) query = query.gte('created_time', dateCutoff.toISOString());
        const { data } = await query.order('created_time', { ascending: false });
        return data || [];
      }
    },
    enabled: !!account?.platform_user_id,
  });

  // Compute stats from filtered posts
  const computedStats = useMemo(() => {
    if (!filteredPosts?.length) return null;
    
    const posts = filteredPosts;
    const count = posts.length;
    const totalLikes = posts.reduce((s: number, p: any) => s + (p.likes || 0), 0);
    const totalComments = posts.reduce((s: number, p: any) => s + (p.comments || 0), 0);
    const totalViews = posts.reduce((s: number, p: any) => s + (p.views || 0), 0);
    const totalShares = posts.reduce((s: number, p: any) => s + (p.shares || 0), 0);
    
    // Day performance
    const dayMap: Record<string, { count: number; totalEng: number }> = {};
    posts.forEach((p: any) => {
      const day = p.weekday?.trim();
      if (!day) return;
      if (!dayMap[day]) dayMap[day] = { count: 0, totalEng: 0 };
      dayMap[day].count++;
      dayMap[day].totalEng += (p.likes || 0) + (p.comments || 0);
    });
    const dayPerformance = Object.entries(dayMap).map(([day, d]) => ({
      day,
      count: d.count,
      avgEngagement: Number((d.totalEng / d.count).toFixed(1)),
      totalEngagement: d.totalEng,
    }));

    // Hourly performance
    const hourMap: Record<number, { count: number; totalEng: number }> = {};
    posts.forEach((p: any) => {
      const hour = p.hour;
      if (hour == null) return;
      if (!hourMap[hour]) hourMap[hour] = { count: 0, totalEng: 0 };
      hourMap[hour].count++;
      hourMap[hour].totalEng += (p.likes || 0) + (p.comments || 0);
    });
    const hourlyPerformance = Object.entries(hourMap)
      .map(([h, d]) => ({
        hour: `${h}:00`,
        count: d.count,
        avgEngagement: Number((d.totalEng / d.count).toFixed(1)),
        totalEngagement: d.totalEng,
      }))
      .sort((a, b) => parseInt(a.hour) - parseInt(b.hour));

    // Best posting times
    const bestDays = [...dayPerformance].sort((a, b) => b.avgEngagement - a.avgEngagement)
      .map(d => ({ weekday: d.day, avg_engagement: d.avgEngagement, posts_count: d.count }));
    const bestHours = Object.entries(hourMap)
      .map(([h, d]) => ({ hour: parseInt(h), avg_engagement: Number((d.totalEng / d.count).toFixed(1)), posts_count: d.count }))
      .sort((a, b) => b.avg_engagement - a.avg_engagement);

    return {
      avg_likes: count > 0 ? totalLikes / count : 0,
      avg_comments: count > 0 ? totalComments / count : 0,
      avg_views: count > 0 ? totalViews / count : 0,
      total_likes: totalLikes,
      total_comments: totalComments,
      total_views: totalViews,
      total_shares: totalShares,
      total_posts: count,
      dayPerformance,
      hourlyPerformance,
      bestDays,
      bestHours,
    };
  }, [filteredPosts]);

  // Prepare chart data based on selected metric
  const getChartData = () => {
    if (!historicalData?.length) return [];
    
    return historicalData.map(entry => {
      const isYouTube = account?.platform === 'youtube';
      const isTikTok = account?.platform === 'tiktok';
      
      let followersCount = 0;
      if (isYouTube) {
        followersCount = (entry as any).subscriber_count || 0;
      } else if (isTikTok) {
        followersCount = (entry as any).follower_count || 0;
      } else {
        followersCount = (entry as any).followers_count || 0;
      }
      
      const baseData = {
        date: new Date(entry.created_at).toLocaleDateString(),
        followers: followersCount
      };

      switch (selectedMetric) {
        case 'followers':
          return { ...baseData, value: followersCount };
        case 'views':
          return { ...baseData, value: entry.total_views || 0 };
        case 'posts':
          return { ...baseData, value: entry.total_posts || (entry as any).posts_count || 0 };
        case 'comments':
          return { ...baseData, value: entry.total_comments || 0 };
        case 'engagement':
          let avgLikes = 0;
          let avgComments = 0;
          if (isYouTube) {
            avgLikes = account?.youtubeData?.avg_likes;
            avgComments = account?.youtubeData?.avg_comments;
          } else if (isTikTok) {
            avgLikes = account?.tiktokData?.avg_likes;
            avgComments = account?.tiktokData?.avg_comments;
          } else {
            avgLikes = account?.instagramData?.avg_likes;
            avgComments = account?.instagramData?.avg_comments;
          }
          const engagementRate = parseFloat(calculateEngagementRate(
            avgLikes,
            avgComments,
            followersCount
          ));
          return { ...baseData, value: engagementRate };
        default:
          return { ...baseData, value: followersCount };
      }
    });
  };

  const chartData = getChartData();

  const handleEmailReport = useCallback(async () => {
    if (!recipientEmail || !account) return;
    setSendingEmail(true);
    try {
      const { error } = await supabase.functions.invoke('send-report-email', {
        body: {
          account_username: account.username,
          platform: account.platform || 'instagram',
          recipient_email: recipientEmail,
        },
      });
      if (error) throw error;
      toast({ title: 'Report sent!', description: `Email sent to ${recipientEmail}` });
      setEmailDialogOpen(false);
    } catch (err: any) {
      toast({ title: 'Failed to send', description: err.message, variant: 'destructive' });
    } finally {
      setSendingEmail(false);
    }
  }, [recipientEmail, account]);

  const generateStatsPDF = () => {
    if (!account) return;
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.width;
    const pageHeight = doc.internal.pageSize.height;
    const margin = 20;
    const contentWidth = pageWidth - 2 * margin;
    let y = margin;

    const platformData = account.platform === 'youtube' ? account.youtubeData
      : account.platform === 'tiktok' ? account.tiktokData
      : account.instagramData;

    const followersLabel = account.platform === 'youtube' ? 'Subscribers' : 'Followers';
    const followersCount = account.platform === 'youtube'
      ? account.youtubeData?.subscriber_count || 0
      : account.platform === 'tiktok'
      ? account.tiktokData?.follower_count || 0
      : account.instagramData?.followers_count || 0;

    const checkPage = (needed: number) => {
      if (y + needed > pageHeight - 25) { doc.addPage(); y = margin; }
    };

    const drawBox = (x: number, bY: number, w: number, h: number, fill = '#FFFFFF') => {
      doc.setFillColor(fill); doc.setDrawColor('#000000'); doc.setLineWidth(0.8);
      doc.rect(x, bY, w, h, 'FD');
    };

    const sectionHeader = (title: string) => {
      checkPage(20);
      doc.setFillColor('#000000'); doc.rect(margin, y, contentWidth, 10, 'F');
      doc.setFontSize(13); doc.setFont(undefined, 'bold'); doc.setTextColor('#FFFFFF');
      doc.text(title.toUpperCase(), margin + 5, y + 7);
      y += 16;
      doc.setTextColor('#000000');
    };

    const statBox = (x: number, bY: number, w: number, label: string, value: string) => {
      drawBox(x, bY, w, 28, '#F5F5F0');
      doc.setFontSize(9); doc.setFont(undefined, 'normal'); doc.setTextColor('#666666');
      doc.text(label.toUpperCase(), x + w / 2, bY + 10, { align: 'center' });
      doc.setFontSize(16); doc.setFont(undefined, 'bold'); doc.setTextColor('#000000');
      doc.text(value, x + w / 2, bY + 22, { align: 'center' });
    };

    // ── TITLE BAR ──
    doc.setFillColor('#000000'); doc.rect(0, 0, pageWidth, 38, 'F');
    doc.setFontSize(22); doc.setFont(undefined, 'bold'); doc.setTextColor('#FFFFFF');
    doc.text(`@${account.username}`, margin, 18);
    doc.setFontSize(10); doc.setFont(undefined, 'normal');
    doc.text(`${(account.platform || '').charAt(0).toUpperCase() + (account.platform || '').slice(1)} Analytics Report`, margin, 28);
    doc.setFontSize(9);
    doc.text(`Generated ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`, pageWidth - margin, 28, { align: 'right' });
    y = 48;
    doc.setTextColor('#000000');

    // ── BIO ──
    if (platformData?.biography) {
      drawBox(margin, y, contentWidth, 18, '#F5F5F0');
      doc.setFontSize(9); doc.setFont(undefined, 'normal'); doc.setTextColor('#444444');
      const bioLines = doc.splitTextToSize(platformData.biography, contentWidth - 10);
      doc.text(bioLines.slice(0, 2), margin + 5, y + 7);
      y += 24;
    }

    // ── KEY METRICS (4 boxes) ──
    sectionHeader('Performance Overview');
    const boxW = (contentWidth - 9) / 4;
    statBox(margin, y, boxW, followersLabel, formatNumber(followersCount));
    statBox(margin + boxW + 3, y, boxW, 'Total Views', formatNumber(platformData?.total_views));
    statBox(margin + (boxW + 3) * 2, y, boxW, account.platform === 'youtube' ? 'Videos' : 'Posts', formatNumber(platformData?.total_posts));
    const engRate = calculateEngagementRate(platformData?.avg_likes, platformData?.avg_comments, followersCount);
    statBox(margin + (boxW + 3) * 3, y, boxW, 'Engagement', `${engRate}%`);
    y += 36;

    // ── AVERAGE METRICS (3 boxes) ──
    const avgBoxW = (contentWidth - 6) / 3;
    statBox(margin, y, avgBoxW, 'Avg Likes', formatNumber(platformData?.avg_likes));
    statBox(margin + avgBoxW + 3, y, avgBoxW, 'Avg Comments', formatNumber(platformData?.avg_comments));
    statBox(margin + (avgBoxW + 3) * 2, y, avgBoxW, 'Avg Views', formatNumber(platformData?.avg_views));
    y += 36;

    // ── ENGAGEMENT SUMMARY ──
    sectionHeader('Engagement Breakdown');
    const summaryItems = [
      { label: 'Total Likes', value: formatNumber(platformData?.total_likes) },
      { label: 'Total Comments', value: formatNumber(platformData?.total_comments) },
      { label: 'Total Views', value: formatNumber(platformData?.total_views) },
      { label: 'Engagement Rate', value: `${engRate}%` },
    ];
    summaryItems.forEach((item, i) => {
      const rowY = y + i * 12;
      checkPage(12);
      doc.setFillColor(i % 2 === 0 ? '#F5F5F0' : '#FFFFFF');
      doc.setDrawColor('#000000'); doc.setLineWidth(0.4);
      doc.rect(margin, rowY, contentWidth, 11, 'FD');
      doc.setFontSize(10); doc.setFont(undefined, 'normal'); doc.setTextColor('#333333');
      doc.text(item.label, margin + 5, rowY + 7.5);
      doc.setFont(undefined, 'bold');
      doc.text(item.value, pageWidth - margin - 5, rowY + 7.5, { align: 'right' });
    });
    y += summaryItems.length * 12 + 8;

    // ── CONTENT MIX ──
    if (account.platform !== 'tiktok') {
      checkPage(40);
      sectionHeader('Content Mix');
      if (account.platform === 'youtube') {
        const shorts = account.youtubeData?.short_videos || 0;
        const longs = account.youtubeData?.long_videos || 0;
        const halfW = (contentWidth - 3) / 2;
        statBox(margin, y, halfW, 'Short Videos', formatNumber(shorts));
        statBox(margin + halfW + 3, y, halfW, 'Long Videos', formatNumber(longs));
      } else {
        const images = account.instagramData?.image_posts || 0;
        const videos = account.instagramData?.video_posts || 0;
        const halfW = (contentWidth - 3) / 2;
        statBox(margin, y, halfW, 'Image Posts', formatNumber(images));
        statBox(margin + halfW + 3, y, halfW, 'Video Posts', formatNumber(videos));
      }
      y += 36;
    }

    // ── BEST POSTING TIMES ──
    const bestPostingTimes = platformData?.best_posting_times as any;
    if (bestPostingTimes) {
      checkPage(50);
      sectionHeader('Best Posting Times');
      
      const bestDays = bestPostingTimes.best_days || [];
      const bestHours = bestPostingTimes.best_hours || [];

      if (bestDays.length > 0) {
        doc.setFontSize(11); doc.setFont(undefined, 'bold');
        doc.text('Top Days', margin, y + 5); y += 10;
        bestDays.slice(0, 5).forEach((day: any, i: number) => {
          checkPage(10);
          doc.setFillColor(i % 2 === 0 ? '#F5F5F0' : '#FFFFFF');
          doc.rect(margin, y, contentWidth, 9, 'FD');
          doc.setFontSize(9); doc.setFont(undefined, 'normal'); doc.setTextColor('#333333');
          doc.text(`${day.weekday || day.day}`, margin + 5, y + 6.5);
          doc.setFont(undefined, 'bold');
          doc.text(`${(day.avg_engagement || 0).toFixed(1)}% avg engagement`, pageWidth - margin - 5, y + 6.5, { align: 'right' });
          y += 10;
        });
        y += 6;
      }

      if (bestHours.length > 0) {
        checkPage(20);
        doc.setFontSize(11); doc.setFont(undefined, 'bold'); doc.setTextColor('#000000');
        doc.text('Top Hours (UTC)', margin, y + 5); y += 10;
        bestHours.slice(0, 5).forEach((h: any, i: number) => {
          checkPage(10);
          doc.setFillColor(i % 2 === 0 ? '#F5F5F0' : '#FFFFFF');
          doc.rect(margin, y, contentWidth, 9, 'FD');
          doc.setFontSize(9); doc.setFont(undefined, 'normal'); doc.setTextColor('#333333');
          doc.text(`${h.hour}:00`, margin + 5, y + 6.5);
          doc.setFont(undefined, 'bold');
          doc.text(`${(h.avg_engagement || 0).toFixed(1)}% avg engagement`, pageWidth - margin - 5, y + 6.5, { align: 'right' });
          y += 10;
        });
        y += 6;
      }
    }

    // ── TOP POSTS ──
    const topPosts = platformData?.top_posts as any;
    if (topPosts) {
      checkPage(50);
      sectionHeader('Top Performing Posts');
      const posts = Array.isArray(topPosts) ? topPosts : (topPosts.top_by_views || []);
      posts.slice(0, 8).forEach((post: any, i: number) => {
        checkPage(12);
        doc.setFillColor(i % 2 === 0 ? '#F5F5F0' : '#FFFFFF');
        doc.rect(margin, y, contentWidth, 11, 'FD');
        doc.setFontSize(9); doc.setFont(undefined, 'normal'); doc.setTextColor('#333333');
        const title = (post.title || post.caption || `Post ${i + 1}`).substring(0, 40);
        doc.text(`#${i + 1}  ${title}`, margin + 5, y + 7.5);
        doc.setFont(undefined, 'bold');
        const stats = `${formatNumber(post.views || 0)} views · ${formatNumber(post.likes || 0)} likes`;
        doc.text(stats, pageWidth - margin - 5, y + 7.5, { align: 'right' });
        y += 12;
      });
      y += 6;
    }

    // ── AI INSIGHTS ──
    const aiSummary = account.instagramData?.ai_summary as any;
    if (aiSummary) {
      doc.addPage(); y = margin;
      sectionHeader('AI Insights (Powered by Google Gemini)');
      
      const addSection = (title: string, content: string) => {
        if (!content) return;
        checkPage(20);
        doc.setFontSize(10); doc.setFont(undefined, 'bold'); doc.setTextColor('#000000');
        doc.text(title, margin, y); y += 6;
        doc.setFontSize(9); doc.setFont(undefined, 'normal'); doc.setTextColor('#444444');
        const lines = doc.splitTextToSize(content, contentWidth);
        lines.forEach((line: string) => { checkPage(6); doc.text(line, margin, y); y += 5; });
        y += 4;
      };

      if (aiSummary.account_overview) {
        addSection('Account Overview', aiSummary.account_overview.summary || '');
        addSection('Content Type', aiSummary.account_overview.content_type || '');
        addSection('Audience Engagement', aiSummary.account_overview.audience_engagement || '');
      }
      if (aiSummary.content_strategy) {
        addSection('Optimal Posting', aiSummary.content_strategy.optimal_posting || '');
        addSection('Content Recommendations', aiSummary.content_strategy.content_recommendations || '');
      }
      if (aiSummary.action_items?.length > 0) {
        checkPage(20);
        doc.setFontSize(10); doc.setFont(undefined, 'bold'); doc.setTextColor('#000000');
        doc.text('Action Items', margin, y); y += 7;
        aiSummary.action_items.forEach((item: string, i: number) => {
          checkPage(8);
          doc.setFontSize(9); doc.setFont(undefined, 'normal'); doc.setTextColor('#444444');
          const lines = doc.splitTextToSize(`${i + 1}. ${item}`, contentWidth - 5);
          lines.forEach((line: string) => { checkPage(5); doc.text(line, margin + 3, y); y += 5; });
          y += 2;
        });
      }
    }

    // ── FOOTER on every page ──
    const totalPages = doc.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setFillColor('#000000'); doc.rect(0, pageHeight - 12, pageWidth, 12, 'F');
      doc.setFontSize(8); doc.setFont(undefined, 'normal'); doc.setTextColor('#FFFFFF');
      doc.text(`@${account.username} · Page ${p}/${totalPages}`, margin, pageHeight - 4);
      doc.text('Generated by HindSight', pageWidth - margin, pageHeight - 4, { align: 'right' });
    }

    doc.save(`${account.username}_full_report_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  if (accountLoading) {
    return (
        <div className="min-h-screen flex w-full bg-background">
          <AppSidebar />
          <SidebarInset>
            <PageLoading message="Loading account details..." />
          </SidebarInset>
        </div>
    );
  }

  if (accountError) {
    console.error('Account query error:', accountError);
    return (
        <div className="min-h-screen flex w-full bg-background">
          <AppSidebar />
          <SidebarInset>
            <div className="flex items-center justify-center h-screen">
              <div className="border-2 border-foreground bg-card shadow-brutal p-8 text-center max-w-md">
                <div className="text-foreground text-lg font-bold mb-4">Error loading account</div>
                <div className="text-destructive text-sm mb-4">
                  {accountError.message || 'Unknown error occurred'}
                </div>
                <div className="w-16 h-16 border-2 border-foreground bg-muted mx-auto flex items-center justify-center">
                  <span className="text-destructive text-lg font-bold">!</span>
                </div>
              </div>
            </div>
          </SidebarInset>
        </div>
    );
  }

  if (!account) {
    return (
        <div className="min-h-screen flex w-full bg-background">
          <AppSidebar />
          <SidebarInset>
            <div className="flex items-center justify-center h-screen">
              <div className="border-2 border-foreground bg-card shadow-brutal p-8 text-center max-w-md">
                <div className="text-foreground text-lg font-bold mb-4">Account not found</div>
                <div className="text-muted-foreground text-sm mb-4">
                  The account with ID {accountId} was not found or you don't have access to it.
                </div>
                <div className="w-16 h-16 border-2 border-foreground bg-muted mx-auto flex items-center justify-center">
                  <span className="text-destructive text-lg font-bold">!</span>
                </div>
              </div>
            </div>
          </SidebarInset>
        </div>
    );
  }

  return (
    <>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar />
        <SidebarInset className="flex flex-col">
          {/* Account Details Section */}
          <div className="px-4 sm:px-6 pb-4 pt-6">
            <AccountHeader
              account={account}
              selectedDateRange={selectedDateRange}
              setSelectedDateRange={setSelectedDateRange}
              onExportPDF={generateStatsPDF}
              onEmailReport={() => setEmailDialogOpen(true)}
            />
          </div>

          {/* Tab Navigation */}
          <div className="px-4 sm:px-6 pb-2">
            <TabNavigation selectedTab={selectedTab} onTabChange={setSelectedTab} />
          </div>

          {/* Tab Content */}
          <div className="flex-1">
            <div className="max-w-7xl mx-auto p-6 space-y-8">
              {selectedTab === 'overview' && (
                <>
                  <PostGrid account={account} />
                  <OverviewTab
                    account={account}
                    selectedMetric={selectedMetric}
                    onMetricChange={setSelectedMetric}
                    chartData={chartData}
                  />
                </>
              )}

              {selectedTab === 'engagement' && (
                <EngagementTab account={account} computedStats={computedStats} />
              )}

              {selectedTab === 'content' && (
                <ContentTab 
                  account={account} 
                  historicalData={historicalData}
                  filteredPosts={filteredPosts}
                />
              )}

              {selectedTab === 'posts' && (
                <PostsTab account={account} filteredPosts={filteredPosts} selectedDateRange={selectedDateRange} />
              )}

              {selectedTab === 'ai-insights' && (
                <AIInsightsTab account={account} />
              )}
            </div>
          </div>
        </SidebarInset>
      </div>

      <Dialog open={emailDialogOpen} onOpenChange={setEmailDialogOpen}>
        <DialogContent className="border-2 border-foreground bg-background">
          <DialogHeader>
            <DialogTitle className="text-foreground font-bold">Email Report for @{account?.username}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-bold text-foreground mb-1 block">Recipient Email</label>
              <Input
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="email@example.com"
                className="border-2 border-foreground"
              />
            </div>
            <Button
              onClick={handleEmailReport}
              disabled={sendingEmail || !recipientEmail}
              className="w-full bg-foreground text-background hover:bg-foreground/90 font-bold border-2 border-foreground"
            >
              {sendingEmail ? 'Sending...' : 'Send Report'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default AccountDetails;
