import Cookies from 'js-cookie';
import { supabase } from '@/integrations/supabase/client';

export interface WhitelabelConfig {
  enabled: boolean;
  appName: string;
  logoUrl: string;
  allowedRoutes: string[];
  features: {
    hideAddAccount: boolean;
    hideSubscription: boolean;
    hideProfile: boolean;
    hideReports: boolean;
    hideTopPosts: boolean;
    hideSupport: boolean;
    hideAdmin: boolean;
    allowUserSignup: boolean;
    disableLandingPage: boolean;
    hideDashboardActions: boolean;
    disableAccountDeletion: boolean;
    disableLinkPreview: boolean;
  };
  branding: {
    primaryColor: string;
    secondaryColor: string;
  };
  pricing: {
    pricePerAccount: number;
  };
  domain?: string | null;
  deployment_url?: string | null;
  origin?: string | null;
}

let cachedConfig: WhitelabelConfig | null = null;

const COOKIE_KEY = 'whitelabel_config';
const COOKIE_EXPIRY = 7; // 7 days

// Clear cache and cookies to force reload
export const clearWhitelabelCache = () => {
  cachedConfig = null;
  Cookies.remove(COOKIE_KEY);
};

// Deprecated favicon URL; cookie configs using it are ignored so the new default is used
const DEPRECATED_FAVICON_URL = `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/favicons//favicon.ico`;

// Get config from cookies synchronously
export const getWhitelabelConfigFromCookie = (): WhitelabelConfig | null => {
  try {
    const cookieData = Cookies.get(COOKIE_KEY);
    if (cookieData) {
      const parsed = JSON.parse(cookieData) as WhitelabelConfig;
      if (parsed.logoUrl === DEPRECATED_FAVICON_URL) {
        Cookies.remove(COOKIE_KEY);
        return null;
      }
      return parsed;
    }
  } catch (error) {
    console.error('Error parsing whitelabel config from cookie:', error);
  }
  return null;
};

// Save config to cookies
const saveConfigToCookie = (config: WhitelabelConfig) => {
  try {
    Cookies.set(COOKIE_KEY, JSON.stringify(config), { expires: COOKIE_EXPIRY });
  } catch (error) {
    console.error('Error saving whitelabel config to cookie:', error);
  }
};

// Detect if we're on a whitelabel subdomain and return the subdomain prefix
export const getWhitelabelSubdomain = (): string | null => {
  const currentHostname = window.location.hostname;
  const baseDomain = (import.meta as any).env?.VITE_WHITELABEL_BASE_DOMAIN as string | undefined;
  const effectiveBase = (baseDomain || 'hindsight.social').trim().toLowerCase();
  
  // For hindsight.social -> null (main site)
  // For clientname.hindsight.social -> "clientname"
  if (currentHostname.toLowerCase() !== effectiveBase && currentHostname.toLowerCase().endsWith(`.${effectiveBase}`)) {
    return currentHostname.replace(new RegExp(`\\.${effectiveBase}$`, 'i'), '');
  }
  
  return null;
};

const defaultConfig: WhitelabelConfig = {
  enabled: true,
  appName: "HindSight",
  logoUrl: "/favicon-96x96.png",
  allowedRoutes: [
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
    "/admin/whitelabel"
  ],
  features: {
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
  branding: {
    primaryColor: "hsl(263 70% 50%)",
    secondaryColor: "hsl(210 40% 98%)"
  },
  pricing: {
    pricePerAccount: 17000
  }
};

export const loadWhitelabelConfig = async (): Promise<WhitelabelConfig> => {
  // Return cached config if available
  if (cachedConfig) {
    return cachedConfig;
  }

  try {
    // Get subdomain prefix using the utility function
    const subdomainPrefix = getWhitelabelSubdomain();
    
    // If we have a subdomain prefix, try to load configuration from database
    let dbConfig = null;
    let customPricing = 17000; // Default pricing
    
      if (subdomainPrefix) {
        try {
          const { data: whitelabelConfig } = await supabase
            .from('whitelabel_configs')
            .select('*')
            .eq('subdomain_prefix', subdomainPrefix)
            .eq('is_active', true)
            .maybeSingle();
        
        if (whitelabelConfig) {
          customPricing = whitelabelConfig.price_per_account || 17000;
          
            dbConfig = {
              enabled: true,
              appName: whitelabelConfig.app_name,
              logoUrl: whitelabelConfig.logo_url || defaultConfig.logoUrl,
              allowedRoutes: Array.isArray(whitelabelConfig.allowed_routes) 
                ? whitelabelConfig.allowed_routes 
                : defaultConfig.allowedRoutes,
              features: {
                ...defaultConfig.features,
                ...(whitelabelConfig.features && typeof whitelabelConfig.features === 'object' 
                  ? whitelabelConfig.features 
                  : {})
              },
              branding: {
                primaryColor: whitelabelConfig.primary_color || defaultConfig.branding.primaryColor,
                secondaryColor: whitelabelConfig.secondary_color || defaultConfig.branding.secondaryColor
              },
              pricing: {
                pricePerAccount: customPricing
              },
              domain: whitelabelConfig.domain,
              deployment_url: whitelabelConfig.deployment_url,
              origin: whitelabelConfig.origin
            } as WhitelabelConfig;
          
          console.log(`Loaded whitelabel config for subdomain: ${subdomainPrefix}`, dbConfig);
        }
      } catch (error) {
        console.warn('Could not load whitelabel config from database:', error);
      }
    }

    // If no subdomain prefix (custom domain / Vercel preview domain), attempt lookup by hostname / deployment URL.
    if (!dbConfig) {
      const hostname = window.location.hostname;
      try {
        const { data: byDomain } = await supabase
          .from('whitelabel_configs')
          .select('*')
          .eq('domain', hostname)
          .eq('is_active', true)
          .maybeSingle();

        if (byDomain) {
          customPricing = byDomain.price_per_account || 17000;
          dbConfig = {
            enabled: true,
            appName: byDomain.app_name,
            logoUrl: byDomain.logo_url || defaultConfig.logoUrl,
            allowedRoutes: Array.isArray(byDomain.allowed_routes) ? byDomain.allowed_routes : defaultConfig.allowedRoutes,
            features: {
              ...defaultConfig.features,
              ...(byDomain.features && typeof byDomain.features === 'object' ? byDomain.features : {}),
            },
            branding: {
              primaryColor: byDomain.primary_color || defaultConfig.branding.primaryColor,
              secondaryColor: byDomain.secondary_color || defaultConfig.branding.secondaryColor,
            },
            pricing: {
              pricePerAccount: customPricing,
            },
            domain: byDomain.domain,
            deployment_url: byDomain.deployment_url,
            origin: byDomain.origin,
          } as WhitelabelConfig;

          console.log(`Loaded whitelabel config for domain: ${hostname}`, dbConfig);
        }
      } catch (error) {
        console.warn('Could not load whitelabel config by domain:', error);
      }
    }

    if (!dbConfig) {
      const hostname = window.location.hostname;
      try {
        const { data: byDeployment } = await supabase
          .from('whitelabel_configs')
          .select('*')
          .ilike('deployment_url', `%${hostname}%`)
          .eq('is_active', true)
          .maybeSingle();

        if (byDeployment) {
          customPricing = byDeployment.price_per_account || 17000;
          dbConfig = {
            enabled: true,
            appName: byDeployment.app_name,
            logoUrl: byDeployment.logo_url || defaultConfig.logoUrl,
            allowedRoutes: Array.isArray(byDeployment.allowed_routes)
              ? byDeployment.allowed_routes
              : defaultConfig.allowedRoutes,
            features: {
              ...defaultConfig.features,
              ...(byDeployment.features && typeof byDeployment.features === 'object' ? byDeployment.features : {}),
            },
            branding: {
              primaryColor: byDeployment.primary_color || defaultConfig.branding.primaryColor,
              secondaryColor: byDeployment.secondary_color || defaultConfig.branding.secondaryColor,
            },
            pricing: {
              pricePerAccount: customPricing,
            },
            domain: byDeployment.domain,
            deployment_url: byDeployment.deployment_url,
            origin: byDeployment.origin,
          } as WhitelabelConfig;

          console.log(`Loaded whitelabel config for deployment host: ${hostname}`, dbConfig);
        }
      } catch (error) {
        console.warn('Could not load whitelabel config by deployment_url:', error);
      }
    }

    // If we have a database config, use it and cache it
    if (dbConfig) {
      cachedConfig = dbConfig;
      saveConfigToCookie(cachedConfig);
      return cachedConfig;
    }

    // For main domain or fallback cases, use default configuration only
    console.log('Using default configuration for main domain or fallback');
    
    cachedConfig = defaultConfig;
    saveConfigToCookie(cachedConfig);
    return cachedConfig;
  } catch (error) {
    console.error('Error loading whitelabel config:', error);
    cachedConfig = defaultConfig;
    saveConfigToCookie(defaultConfig);
    return defaultConfig;
  }
};

// Add cross-origin protection function
export const validateOriginAccess = (userOrigin: string | null, configOrigin: string | null): boolean => {
  // If no origin restriction is set, allow access
  if (!configOrigin) {
    return true;
  }
  
  // If user has no origin (main site users), only allow if config allows null origin
  if (!userOrigin) {
    return configOrigin === null;
  }
  
  // Exact match required
  return userOrigin === configOrigin;
};

export const isRouteAllowed = (path: string, allowedRoutes: string[]): boolean => {
  // Check exact matches first
  if (allowedRoutes.includes(path)) {
    return true;
  }
  
  // Allow subpaths of allowed routes (e.g., /ai-brain allows /ai-brain/sources)
  if (allowedRoutes.some(route => !route.includes(':') && path.startsWith(route + '/'))) {
    return true;
  }
  
  // Check pattern matches (e.g., /account/:accountId matches /account/123)
  return allowedRoutes.some(route => {
    if (route.includes(':')) {
      const routePattern = route.replace(/:[^/]+/g, '[^/]+');
      const regex = new RegExp(`^${routePattern}$`);
      return regex.test(path);
    }
    return false;
  });
};

// Utility function to get the correct domain for a user's origin
export const getCorrectDomainForOrigin = async (origin: string): Promise<string | null> => {
  try {
    console.log('🔍 Looking up whitelabel config for origin:', origin);
    
    const { data: whitelabelConfig, error } = await supabase
      .from('whitelabel_configs')
      .select('app_name, deployment_url, domain, subdomain_prefix')
      .eq('origin', origin)
      .eq('is_active', true)
      .single();

    console.log('📊 Whitelabel config found:', whitelabelConfig);

    if (error || !whitelabelConfig) {
      console.log('❌ No whitelabel config found for origin:', origin, error);
      return null;
    }

    // Priority: deployment_url > domain > subdomain_prefix (NOT app_name)
    if (whitelabelConfig.deployment_url) {
      const cleanUrl = whitelabelConfig.deployment_url.replace(/\/$/, '');
      console.log('✅ Using deployment_url:', cleanUrl);
      return cleanUrl;
    }
    
    if (whitelabelConfig.domain) {
      const domainUrl = whitelabelConfig.domain.startsWith('http') 
        ? whitelabelConfig.domain.replace(/\/$/, '')
        : `https://${whitelabelConfig.domain}`;
      console.log('✅ Using custom domain:', domainUrl);
      return domainUrl;
    }
    
    if (whitelabelConfig.subdomain_prefix) {
      const subdomainUrl = `https://${whitelabelConfig.subdomain_prefix}.hindsight.social`;
      console.log('✅ Using subdomain prefix:', subdomainUrl);
      return subdomainUrl;
    }

    console.log('⚠️ No valid domain configuration found, only app_name available');
    return null;
  } catch (error) {
    console.error('Error getting correct domain for origin:', error);
    return null;
  }
};

// Check if current domain matches the expected domain for origin
export const shouldRedirectForOrigin = async (origin: string): Promise<{ shouldRedirect: boolean; targetDomain?: string }> => {
  try {
    // Step 1: Get user's origin (already passed as parameter)
    console.log('🔍 Checking redirect for user origin:', origin);
    
    // Step 2: Get the appropriate/correct domain for this origin
    const appropriateDomain = await getCorrectDomainForOrigin(origin);
    console.log('📍 Appropriate domain for origin:', appropriateDomain);
    
    if (!appropriateDomain) {
      console.log('❌ No appropriate domain found for origin, no redirect needed');
      return { shouldRedirect: false };
    }

    // Step 3: Get current domain/link where user is accessing from
    const currentDomain = window.location.origin;
    console.log('🌐 Current domain:', currentDomain);
    
    // Step 4: Compare and decide if redirect is needed
    const shouldRedirect = currentDomain !== appropriateDomain;
    console.log('🔄 Should redirect:', shouldRedirect, currentDomain, '!=', appropriateDomain);
    
    if (shouldRedirect) {
      return { shouldRedirect: true, targetDomain: appropriateDomain };
    }

    return { shouldRedirect: false };
  } catch (error) {
    console.error('Error in shouldRedirectForOrigin:', error);
    return { shouldRedirect: false };
  }
};