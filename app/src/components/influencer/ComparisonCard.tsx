import { AccountData } from '@/types/accountTypes';
import { computeCredibilityScore } from '@/utils/credibilityScore';
import { CredibilityBadge } from './CredibilityBadge';
import { formatNumber } from '@/utils/accountUtils';
import { cn } from '@/lib/utils';
import { Instagram, Youtube, Video } from 'lucide-react';

interface ComparisonCardProps {
  account: AccountData;
  bestMetrics?: Record<string, string>; // metric key -> account id of winner
  className?: string;
}

const PlatformIcon = ({ platform }: { platform: string }) => {
  switch (platform) {
    case 'youtube': return <Youtube className="h-4 w-4 text-red-400" />;
    case 'tiktok': return <Video className="h-4 w-4 text-cyan-400" />;
    default: return <Instagram className="h-4 w-4 text-purple-400" />;
  }
};

export const ComparisonCard = ({ account, bestMetrics = {}, className }: ComparisonCardProps) => {
  const platform = account.platform || 'instagram';
  const data = platform === 'youtube' ? account.youtubeData
    : platform === 'tiktok' ? account.tiktokData
    : account.instagramData;

  const credibility = computeCredibilityScore(account);

  const followers = (data as any)?.followers_count
    ?? (data as any)?.subscriber_count
    ?? (data as any)?.follower_count
    ?? 0;
  const engagementRate = (data as any)?.engagement_rate ?? 0;
  const avgViews = (data as any)?.avg_views ?? 0;
  const totalPosts = (data as any)?.total_posts ?? 0;
  const profilePic = (data as any)?.profile_picture_url;

  const isWinner = (metric: string) => bestMetrics[metric] === account.id;

  const metrics = [
    { key: 'followers', label: platform === 'youtube' ? 'Subscribers' : 'Followers', value: formatNumber(followers) },
    { key: 'engagement', label: 'Engagement', value: `${engagementRate.toFixed(2)}%` },
    { key: 'avgViews', label: 'Avg Views', value: formatNumber(avgViews) },
    { key: 'posts', label: 'Posts', value: formatNumber(totalPosts) },
  ];

  return (
    <div className={cn('glass-card border-white/10 rounded-xl p-5 space-y-4 flex-1 min-w-[240px]', className)}>
      {/* Profile header */}
      <div className="flex items-center gap-3">
        {profilePic ? (
          <img src={profilePic} alt={account.username} className="w-12 h-12 rounded-full object-cover border border-white/10" />
        ) : (
          <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center">
            <PlatformIcon platform={platform} />
          </div>
        )}
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white truncate">@{account.username}</p>
          <div className="flex items-center gap-2">
            <PlatformIcon platform={platform} />
            <CredibilityBadge result={credibility} variant="compact" />
          </div>
        </div>
      </div>

      {/* Metrics */}
      <div className="space-y-2">
        {metrics.map((m) => (
          <div
            key={m.key}
            className={cn(
              'flex justify-between items-center px-3 py-2 rounded-lg text-sm',
              isWinner(m.key) ? 'bg-green-500/10 border border-green-500/20' : 'bg-white/5'
            )}
          >
            <span className="text-muted-foreground">{m.label}</span>
            <span className={cn('font-semibold', isWinner(m.key) ? 'text-green-400' : 'text-white')}>
              {m.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
