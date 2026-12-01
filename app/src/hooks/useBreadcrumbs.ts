import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';

export interface BreadcrumbItem {
  label: string;
  path?: string;
}

const ROUTE_BREADCRUMBS: Record<string, BreadcrumbItem[]> = {
  '/dashboard': [{ label: 'Influencer Hub' }],
  '/top-posts': [{ label: 'Analytics', path: '/dashboard' }, { label: 'Content Intel' }],
  '/compare': [{ label: 'Analytics', path: '/dashboard' }, { label: 'Compare' }],
  '/reports': [{ label: 'AI Insights' }],
  '/ai-brain': [{ label: 'Content', path: '/campaigns' }, { label: 'AI Brain' }],
  '/ai-brain/sources': [{ label: 'Content', path: '/campaigns' }, { label: 'AI Brain', path: '/ai-brain' }, { label: 'Transcript Sources' }],
  '/campaigns': [{ label: 'Content', path: '/campaigns' }, { label: 'Campaigns' }],
  '/alerts': [{ label: 'Watchlist Alerts' }],
  '/support2': [{ label: 'Support & Help' }],
  '/admin': [{ label: 'Admin' }],
  '/admin/api-tester': [{ label: 'Admin', path: '/admin' }, { label: 'API Tester' }],
  '/admin/whitelabel': [{ label: 'Admin', path: '/admin' }, { label: 'Whitelabel' }],
  '/admin/referral-management': [{ label: 'Admin', path: '/admin' }, { label: 'Referrals' }],
  '/admin/banners': [{ label: 'Admin', path: '/admin' }, { label: 'Banners' }],
  '/profile': [{ label: 'Profile' }],
  '/api-docs': [{ label: 'API reference' }],
  '/subscription': [{ label: 'Subscription & Billing' }],
};

/**
 * Returns breadcrumbs for the current route.
 * Pages can override by passing breadcrumbs explicitly to PageHeader.
 */
export function useBreadcrumbs(): BreadcrumbItem[] | undefined {
  const { pathname } = useLocation();
  return useMemo(() => {
    if (pathname.startsWith("/connected-account/")) {
      return [
        { label: "Analytics", path: "/dashboard" },
        { label: "Connected account" },
      ];
    }
    return ROUTE_BREADCRUMBS[pathname];
  }, [pathname]);
}
