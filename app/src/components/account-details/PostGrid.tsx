
import { AccountData } from '@/types/accountTypes';
import { Database, Calendar } from 'lucide-react';
import { formatNumber } from '@/utils/accountUtils';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface PostGridProps {
  account: AccountData;
}

export const PostGrid = ({ account }: PostGridProps) => {
  const platform = account.platform || 'instagram';
  const platformUserId = account.platform_user_id;

  const { data: postsInfo } = useQuery({
    queryKey: ['post-grid-info', platform, platformUserId],
    queryFn: async () => {
      if (!platformUserId) return null;

      const dateCol = platform === 'youtube' ? 'published_at' : 'created_time';
      const postsTable =
        platform === 'youtube' ? 'youtube_posts'
        : platform === 'tiktok' ? 'tiktok_posts'
        : 'instagram_posts';
      const summaryTable =
        platform === 'youtube' ? 'youtube_account_data'
        : platform === 'tiktok' ? 'tiktok_account_data'
        : 'instagram_account_data';

      const { count: indexedCount } = await supabase
        .from(postsTable)
        .select('*', { count: 'exact', head: true })
        .eq('platform_user_id', platformUserId);

      const { data: summaryRow } = await supabase
        .from(summaryTable)
        .select(platform === 'instagram' ? 'total_posts, posts_count' : 'total_posts')
        .eq('platform_user_id', platformUserId)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      const summaryTotal =
        summaryRow?.total_posts ??
        (platform === 'instagram' ? (summaryRow as { posts_count?: number })?.posts_count : undefined) ??
        null;

      const [oldest, newest] = await Promise.all([
        supabase.from(postsTable).select(dateCol).eq('platform_user_id', platformUserId).order(dateCol, { ascending: true }).limit(1),
        supabase.from(postsTable).select(dateCol).eq('platform_user_id', platformUserId).order(dateCol, { ascending: false }).limit(1),
      ]);

      const fmt = (d: string) => new Date(d).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      const oldestDate = oldest.data?.[0]?.[dateCol];
      const newestDate = newest.data?.[0]?.[dateCol];

      return {
        indexedCount: indexedCount ?? 0,
        summaryTotal: summaryTotal != null ? Number(summaryTotal) : null,
        dateRange: oldestDate && newestDate ? { oldest: fmt(oldestDate), newest: fmt(newestDate) } : null,
      };
    },
    enabled: !!platformUserId,
  });

  if (postsInfo == null) return null;

  return (
    <div className="border-2 border-foreground bg-card p-4 flex flex-wrap items-center gap-x-6 gap-y-2">
      <div className="flex items-center gap-2">
        <Database className="w-4 h-4 text-foreground" />
        <span className="text-sm font-bold text-foreground">{formatNumber(postsInfo.indexedCount)} posts indexed</span>
        {postsInfo.summaryTotal != null && postsInfo.summaryTotal >= postsInfo.indexedCount && (
          <span className="text-xs text-muted-foreground">of {formatNumber(postsInfo.summaryTotal)}</span>
        )}
      </div>
      {postsInfo.dateRange && (
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-foreground" />
          <span className="text-xs text-muted-foreground">{postsInfo.dateRange.oldest} — {postsInfo.dateRange.newest}</span>
        </div>
      )}
    </div>
  );
};
