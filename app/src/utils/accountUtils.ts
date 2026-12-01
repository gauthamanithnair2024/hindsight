
export const formatNumber = (num: number | null) => {
  if (!num) return '0';
  if (num >= 1000000000) {
    return (num / 1000000000).toFixed(1) + 'B';
  }
  if (num >= 1000000) {
    return (num / 1000000).toFixed(1) + 'M';
  }
  if (num >= 1000) {
    return (num / 1000).toFixed(1) + 'K';
  }
  return Math.round(num).toString();
};

export const calculateEngagementRate = (
  avgLikes: number | null, 
  avgComments: number | null, 
  followers: number | null
): string => {
  if (!followers || followers === 0) return '0.00';
  const avgEngagement = (avgLikes || 0) + (avgComments || 0);
  return ((avgEngagement / followers) * 100).toFixed(2);
};

export const getMetricLabel = (metric: string, platform: string) => {
  switch (metric) {
    case 'followers': return platform === 'youtube' ? 'Subscribers' : 'Followers';
    case 'views': return 'Total Views';
    case 'posts': return platform === 'youtube' ? 'Total Videos' : 'Total Posts';
    case 'comments': return 'Total Comments';
    case 'engagement': return 'Engagement Rate (%)';
    default: return platform === 'youtube' ? 'Subscribers' : 'Followers';
  }
};

export const getMetricColor = (metric: string) => {
  switch (metric) {
    case 'followers': return '#8B5CF6';
    case 'views': return '#10B981';
    case 'posts': return '#F59E0B';
    case 'comments': return '#EF4444';
    case 'engagement': return '#3B82F6';
    default: return '#8B5CF6';
  }
};
