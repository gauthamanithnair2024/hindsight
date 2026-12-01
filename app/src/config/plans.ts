export interface Plan {
  id: 'starter' | 'pro' | 'agency';
  name: string;
  priceINR: number;
  priceUSD: number;
  maxInfluencers: number;
  maxComparisons: number;
  maxReports: number | null;
  prioritySupport: boolean;
  whitelabelReports: boolean;
  features: string[];
}

export const PLANS: Record<string, Plan> = {
  starter: {
    id: 'starter',
    name: 'Starter',
    priceINR: 159900,
    priceUSD: 1900,
    maxInfluencers: 5,
    maxComparisons: 2,
    maxReports: 5,
    prioritySupport: false,
    whitelabelReports: false,
    features: [
      'Up to 5 tracked profiles',
      'Ongoing growth monitoring',
      'Credibility scores',
      'Compare up to 2 profiles',
      '5 PDF reports/month',
      'Multi-platform tracking',
    ],
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    priceINR: 409900,
    priceUSD: 5900,
    maxInfluencers: 25,
    maxComparisons: 4,
    maxReports: null,
    prioritySupport: true,
    whitelabelReports: false,
    features: [
      'Up to 25 tracked profiles',
      'Ongoing growth monitoring',
      'Credibility scores',
      'Compare up to 4 profiles',
      'Unlimited PDF reports',
      'Priority support',
      'Historical growth data',
    ],
  },
  agency: {
    id: 'agency',
    name: 'Agency',
    priceINR: 829900,
    priceUSD: 14900,
    maxInfluencers: 100,
    maxComparisons: 10,
    maxReports: null,
    prioritySupport: true,
    whitelabelReports: true,
    features: [
      'Up to 100 tracked profiles',
      'Ongoing growth monitoring',
      'Credibility scores',
      'Compare up to 10 profiles',
      'Unlimited PDF reports',
      'Priority support',
      'White-label reports',
      'Competitor intelligence',
    ],
  },
};

export const PLAN_LIST: Plan[] = [PLANS.starter, PLANS.pro, PLANS.agency];

export const getPlanById = (id: string): Plan | undefined => PLANS[id];
