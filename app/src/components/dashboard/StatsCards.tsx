
import { CardContent } from '@/components/ui/card';
import { Card as GlowCard } from '@/components/ui/animated-glow-card';
import { Users, Eye, Image } from 'lucide-react';
import { formatNumber } from '@/utils/accountUtils';
import { BadgeDelta } from '@/components/ui/badge-delta';

interface StatsCardsProps {
  stats?: {
    totalFollowers: number;
    totalViews: number;
    totalPosts: number;
  };
  previousStats?: {
    totalFollowers: number;
    totalViews: number;
    totalPosts: number;
  };
  isLoading: boolean;
  hideChanges?: boolean;
  /** When true, the Total Views card is omitted (e.g. OAuth account list has no view totals). */
  hideViewsCard?: boolean;
  accountsWithData?: any[];
}

export const StatsCards = ({
  stats,
  previousStats,
  isLoading,
  hideChanges = false,
  hideViewsCard = false,
  accountsWithData,
}: StatsCardsProps) => {
  const calculateChange = (current: number, previous: number) => {
    return current - previous;
  };

  const followerChange = calculateChange(stats?.totalFollowers || 0, previousStats?.totalFollowers || 0);
  const viewsChange = calculateChange(stats?.totalViews || 0, previousStats?.totalViews || 0);
  const postsChange = calculateChange(stats?.totalPosts || 0, previousStats?.totalPosts || 0);
  const allChangesNegative = hideViewsCard
    ? followerChange < 0 && postsChange < 0
    : followerChange < 0 && viewsChange < 0 && postsChange < 0;

  const shouldHideChanges =
    hideChanges ||
    !previousStats ||
    (hideViewsCard
      ? previousStats.totalFollowers === 0 && previousStats.totalPosts === 0
      : previousStats.totalFollowers === 0 &&
        previousStats.totalViews === 0 &&
        previousStats.totalPosts === 0) ||
    allChangesNegative;

  const formatChange = (change: number) => {
    return formatNumber(Math.abs(change));
  };

  const allStatCards = [
    {
      title: 'Total Followers',
      current: stats?.totalFollowers || 0,
      previous: previousStats?.totalFollowers || 0,
      icon: Users,
      description: 'Across all accounts',
      emoji: '👥',
      accentBg: 'bg-blue-50 dark:bg-blue-950/30',
      accentBorder: 'border-blue-200 dark:border-blue-800',
      iconBg: 'bg-blue-100 dark:bg-blue-900/50',
    },
    {
      title: 'Total Views',
      current: stats?.totalViews || 0,
      previous: previousStats?.totalViews || 0,
      icon: Eye,
      description: 'Content reach',
      emoji: '👀',
      accentBg: 'bg-amber-50 dark:bg-amber-950/30',
      accentBorder: 'border-amber-200 dark:border-amber-800',
      iconBg: 'bg-amber-100 dark:bg-amber-900/50',
    },
    {
      title: 'Total Posts',
      current: stats?.totalPosts || 0,
      previous: previousStats?.totalPosts || 0,
      icon: Image,
      description: 'Published content',
      emoji: '📸',
      accentBg: 'bg-emerald-50 dark:bg-emerald-950/30',
      accentBorder: 'border-emerald-200 dark:border-emerald-800',
      iconBg: 'bg-emerald-100 dark:bg-emerald-900/50',
    },
  ];

  const statCards = hideViewsCard
    ? allStatCards.filter((c) => c.title !== "Total Views")
    : allStatCards;

  const gridCols = hideViewsCard ? "grid-cols-2" : "grid-cols-3";
  const skeletonCount = hideViewsCard ? 2 : 3;

  if (isLoading) {
    return (
      <div className={`grid ${gridCols} gap-3 sm:gap-4 md:gap-6 mb-8`}>
        {Array.from({ length: skeletonCount }, (_, i) => i + 1).map((i) => (
          <GlowCard key={i} className="animate-pulse">
            <CardContent className="p-3 sm:p-4 md:p-6">
              <div className="space-y-2 md:space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-1 md:space-y-2">
                    <div className="h-3 md:h-4 bg-muted rounded w-16 md:w-24" />
                    <div className="h-6 md:h-8 bg-muted rounded w-10 md:w-16" />
                    <div className="h-2 md:h-3 bg-muted rounded w-12 md:w-20" />
                  </div>
                  <div className="w-8 h-8 md:w-12 md:h-12 bg-muted rounded-lg" />
                </div>
              </div>
            </CardContent>
          </GlowCard>
        ))}
      </div>
    );
  }

  return (
    <div className={`grid ${gridCols} gap-3 sm:gap-4 md:gap-6 mb-8`}>
      {statCards.map((stat) => {
        const Icon = stat.icon;
        const change = calculateChange(stat.current, stat.previous);
        const isPositive = change >= 0;
        const hasChange = stat.previous > 0 || stat.current > 0;
        
        return (
          <GlowCard
            key={stat.title}
            className="transition-all duration-300 hover:-translate-y-1 shadow-brutal hover:shadow-brutal-lg"
          >
            <CardContent className="p-3 sm:p-4 md:p-6">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 md:gap-0">
                <div className="flex-1">
                  <div className="flex items-center gap-1 md:gap-2 mb-1 md:mb-2">
                    <span className="text-sm md:text-base">{stat.emoji}</span>
                    <p className="text-muted-foreground text-xs md:text-sm font-medium truncate">{stat.title}</p>
                  </div>
                  
                  <div className="mb-1 md:mb-2">
                    <span className="text-lg sm:text-2xl md:text-3xl font-bold text-foreground tracking-tight">
                      {formatNumber(stat.current)}
                    </span>
                  </div>
                  
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-1 md:gap-0">
                    <p className="text-[10px] md:text-xs text-muted-foreground truncate">{stat.description}</p>
                    
                    {!shouldHideChanges && hasChange && change !== 0 && (
                      <BadgeDelta
                        variant="solid"
                        deltaType={isPositive ? 'increase' : 'decrease'}
                        value={`${isPositive ? '+' : '-'}${formatChange(change)}`}
                      />
                    )}
                  </div>
                </div>
                
                <div className={`p-2 md:p-3 ${stat.iconBg} border-2 border-foreground group-hover:scale-110 transition-transform duration-300 self-end md:self-auto`}>
                  <Icon className="h-4 w-4 md:h-6 md:w-6 text-primary" />
                </div>
              </div>
            </CardContent>
          </GlowCard>
        );
      })}
    </div>
  );
};
