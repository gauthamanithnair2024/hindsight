import { useEffect } from 'react';
import { useWhitelabel } from './useWhitelabel';

export const useDocumentMeta = () => {
  const { appName, logoUrl, config, features } = useWhitelabel();

  useEffect(() => {
    // Update document title
    const title = config?.enabled ? `${appName} - Social Media Analytics` : 'HindSight - Social Media Analytics Without Login';
    document.title = title;

    // Update favicon only for whitelabel
    if (config?.enabled) {
      const existingFavicons = document.querySelectorAll('link[rel="icon"], link[rel="shortcut icon"]');
      existingFavicons.forEach(el => el.remove());
      const newFavicon = document.createElement('link');
      newFavicon.rel = 'icon';
      newFavicon.href = logoUrl;
      newFavicon.type = logoUrl.endsWith('.ico') ? 'image/x-icon' : 'image/png';
      document.head.appendChild(newFavicon);
    }

    // Update meta tags
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) {
      ogTitle.setAttribute('content', title);
    }

    const twitterTitle = document.querySelector('meta[name="twitter:title"]');
    if (twitterTitle) {
      twitterTitle.setAttribute('content', title);
    }

    const description = config?.enabled 
      ? `Track social media analytics with ${appName}` 
      : 'Track any social media account without login credentials. Get comprehensive analytics and insights for any public account with HindSight by Zenith Media Labs.';

    const metaDescription = document.querySelector('meta[name="description"]');
    if (metaDescription) {
      metaDescription.setAttribute('content', description);
    }

    const ogDescription = document.querySelector('meta[property="og:description"]');
    if (ogDescription) {
      ogDescription.setAttribute('content', description);
    }

    const twitterDescription = document.querySelector('meta[name="twitter:description"]');
    if (twitterDescription) {
      twitterDescription.setAttribute('content', description);
    }

    // Handle Open Graph and Twitter images for whitelabel
    if (config?.enabled) {
      if (features.disableLinkPreview) {
        // Remove all Open Graph and Twitter meta tags when link preview is disabled
        const metaTagsToRemove = [
          'meta[property="og:title"]',
          'meta[property="og:description"]', 
          'meta[property="og:image"]',
          'meta[property="og:type"]',
          'meta[property="og:site_name"]',
          'meta[name="twitter:card"]',
          'meta[name="twitter:site"]',
          'meta[name="twitter:title"]',
          'meta[name="twitter:description"]',
          'meta[name="twitter:image"]'
        ];

        metaTagsToRemove.forEach(selector => {
          const tag = document.querySelector(selector);
          if (tag) {
            tag.remove();
          }
        });
      } else {
        // Update Open Graph and Twitter images for whitelabel
        const ogImage = document.querySelector('meta[property="og:image"]');
        if (ogImage) {
          ogImage.setAttribute('content', logoUrl);
        }

        const twitterImage = document.querySelector('meta[name="twitter:image"]');
        if (twitterImage) {
          twitterImage.setAttribute('content', logoUrl);
        }

        // Update site name for branding
        const ogSiteName = document.querySelector('meta[property="og:site_name"]');
        if (ogSiteName) {
          ogSiteName.setAttribute('content', appName);
        } else {
          const newOgSiteName = document.createElement('meta');
          newOgSiteName.setAttribute('property', 'og:site_name');
          newOgSiteName.setAttribute('content', appName);
          document.head.appendChild(newOgSiteName);
        }

        const twitterSite = document.querySelector('meta[name="twitter:site"]');
        if (twitterSite) {
          twitterSite.setAttribute('content', `@${appName.toLowerCase().replace(/\s+/g, '')}`);
        }
      }
    }
  }, [appName, logoUrl, config]);
};