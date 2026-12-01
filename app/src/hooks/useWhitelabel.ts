import { useState, useEffect } from 'react';
import { loadWhitelabelConfig, WhitelabelConfig, getWhitelabelConfigFromCookie } from '@/config/whitelabel';

const DEPRECATED_FAVICON_URL = `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/favicons//favicon.ico`;

// Global cache to prevent multiple requests
let globalConfig: WhitelabelConfig | null = null;
let configPromise: Promise<WhitelabelConfig> | null = null;

function getInitialConfig(): WhitelabelConfig | null {
  const c = globalConfig || getWhitelabelConfigFromCookie();
  if (c?.logoUrl === DEPRECATED_FAVICON_URL) {
    globalConfig = null;
    return null;
  }
  return c;
}

export const useWhitelabel = () => {
  // Initialize with cookie data or global cache for instant access
  const [config, setConfig] = useState<WhitelabelConfig | null>(getInitialConfig);
  const [isLoading, setIsLoading] = useState(!config);

  useEffect(() => {
    const ensureConfig = async () => {
      try {
        setIsLoading(!config);
        // Always attempt to refresh on mount so subdomain changes are respected
        if (configPromise) {
          const whitelabelConfig = await configPromise;
          setConfig(whitelabelConfig);
          globalConfig = whitelabelConfig;
          return;
        }

        configPromise = loadWhitelabelConfig();
        const whitelabelConfig = await configPromise;
        setConfig(whitelabelConfig);
        globalConfig = whitelabelConfig;
        configPromise = null;
      } catch (error) {
        console.error('Failed to load whitelabel config:', error);
        configPromise = null;
      } finally {
        setIsLoading(false);
      }
    };

    ensureConfig();
  }, []);

  return {
    config,
    isLoading,
    appName: config?.appName || 'HindSight',
    logoUrl: config?.logoUrl || '/favicon-96x96.png',
    features: config?.features || {
      hideAddAccount: false,
      hideSubscription: false,
      hideProfile: false,
      hideReports: false,
      hideTopPosts: false,
      hideSupport: false,
      hideAdmin: false,
      allowUserSignup: true,
      disableLandingPage: false,
      hideDashboardActions: false,
      disableAccountDeletion: false,
      disableLinkPreview: false
    },
    // Keep this fallback in sync with `src/config/whitelabel.ts` defaultConfig.allowedRoutes
    // so RouteGuard doesn't "randomly" block new routes when config fails to load.
    allowedRoutes: config?.allowedRoutes || [
      "/dashboard",
      "/account/:accountId",
      "/reports",
      "/top-posts",
      "/starred-posts",
      "/youtube-discovery",
      "/compare",
      "/connected-account/:accountId",
      "/campaigns",
      "/alerts",
      "/support",
      "/support2",
      "/profile",
      "/api-docs",
      "/subscription",
      "/ai-brain",
      "/ai-brain/sources",
      "/admin",
      "/admin/banners",
      "/admin/whitelabel",
    ],
    branding: config?.branding || {
      primaryColor: "hsl(263 70% 50%)",
      secondaryColor: "hsl(210 40% 98%)"
    },
    pricing: config?.pricing || {
      pricePerAccount: 17000,
      starter: 159900,
      pro: 409900,
      agency: 829900
    }
  };
};