import { AccountData } from '@/types/accountTypes';

export interface CategoryScore {
  name: string;
  score: number;
  weight: number;
  description: string;
}

export interface CredibilityResult {
  overall: number;
  categories: CategoryScore[];
}

const getEngagementBenchmark = (followers: number): number => {
  if (followers >= 1000000) return 1.0;
  if (followers >= 500000) return 1.5;
  if (followers >= 100000) return 2.0;
  if (followers >= 50000) return 3.0;
  if (followers >= 10000) return 4.0;
  return 5.0;
};

const clamp = (v: number, min = 0, max = 100) => Math.max(min, Math.min(max, v));

const scoreEngagement = (engagementRate: number, followers: number): number => {
  if (!followers || !engagementRate) return 50;
  const benchmark = getEngagementBenchmark(followers);
  const ratio = engagementRate / benchmark;
  // Too-high engagement can also be suspicious
  if (ratio > 3) return clamp(100 - (ratio - 3) * 20);
  return clamp(ratio * 50 + 25);
};

const scoreGrowth = (growthAnalysis: any): number => {
  if (!growthAnalysis) return 50;
  try {
    const points = Array.isArray(growthAnalysis) ? growthAnalysis : Object.values(growthAnalysis);
    if (points.length < 3) return 50;

    const values = points.map((p: any) => Number(p?.followers || p?.subscriber_count || p?.follower_count || 0)).filter((v: number) => v > 0);
    if (values.length < 3) return 50;

    // Check for spike: any single jump > 30% of total range
    const range = Math.max(...values) - Math.min(...values);
    if (range === 0) return 60; // flat growth is okay
    let maxJump = 0;
    for (let i = 1; i < values.length; i++) {
      maxJump = Math.max(maxJump, Math.abs(values[i] - values[i - 1]));
    }
    const spikeRatio = maxJump / range;
    if (spikeRatio > 0.6) return clamp(30);
    return clamp(70 + (1 - spikeRatio) * 30);
  } catch {
    return 50;
  }
};

const scoreConsistency = (postsByMonth: any): number => {
  if (!postsByMonth) return 50;
  try {
    const months = Array.isArray(postsByMonth) ? postsByMonth : Object.values(postsByMonth);
    if (months.length < 2) return 50;

    const counts = months.map((m: any) => Number(m?.count || m?.posts || 0));
    const avg = counts.reduce((a: number, b: number) => a + b, 0) / counts.length;
    if (avg === 0) return 20;

    const variance = counts.reduce((sum: number, c: number) => sum + Math.pow(c - avg, 2), 0) / counts.length;
    const cv = Math.sqrt(variance) / avg; // coefficient of variation
    return clamp(100 - cv * 60);
  } catch {
    return 50;
  }
};

const scoreAudienceQuality = (
  avgLikes: number | null | undefined,
  avgComments: number | null | undefined,
  avgViews: number | null | undefined,
  followers: number
): number => {
  if (!followers) return 50;

  let score = 50;
  
  // Comments-to-likes ratio (healthy is ~2-5%)
  if (avgLikes && avgComments) {
    const ratio = avgComments / avgLikes;
    if (ratio >= 0.02 && ratio <= 0.15) score += 25;
    else if (ratio > 0.15) score += 10; // unusually high comments
    else score -= 10;
  }

  // Views-to-followers ratio (for video platforms)
  if (avgViews && followers) {
    const viewRatio = avgViews / followers;
    if (viewRatio >= 0.1 && viewRatio <= 2) score += 25;
    else if (viewRatio > 2) score += 10; // viral but possibly inflated
    else score -= 10;
  }

  return clamp(score);
};


export const computeCredibilityScore = (account: AccountData): CredibilityResult => {
  const platform = account.platform || 'instagram';
  const data = platform === 'youtube' ? account.youtubeData
    : platform === 'tiktok' ? account.tiktokData
    : account.instagramData;

  if (!data) {
    return { overall: 0, categories: [] };
  }

  const followers = (data as any).followers_count
    ?? (data as any).subscriber_count
    ?? (data as any).follower_count
    ?? 0;

  const engagementRate = (data as any).engagement_rate ?? 0;

  const categories: CategoryScore[] = [
    {
      name: 'Engagement Authenticity',
      score: scoreEngagement(engagementRate, followers),
      weight: 0.35,
      description: 'Engagement rate benchmarked against follower count',
    },
    {
      name: 'Growth Health',
      score: scoreGrowth((data as any).growth_analysis),
      weight: 0.25,
      description: 'Steady vs. spiky growth patterns',
    },
    {
      name: 'Content Consistency',
      score: scoreConsistency((data as any).posts_by_month),
      weight: 0.20,
      description: 'Posting regularity over time',
    },
    {
      name: 'Audience Quality',
      score: scoreAudienceQuality(
        (data as any).avg_likes,
        (data as any).avg_comments,
        (data as any).avg_views,
        followers
      ),
      weight: 0.20,
      description: 'Comments-to-likes and views-to-followers ratios',
    },
  ];

  const overall = Math.round(
    categories.reduce((sum, c) => sum + c.score * c.weight, 0)
  );

  return {
    overall,
    categories,
  };
};
