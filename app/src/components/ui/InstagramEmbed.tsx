
import { useState } from 'react';
import { ExternalLink, AlertCircle } from 'lucide-react';

interface InstagramEmbedProps {
  url: string;
  className?: string;
}

export const InstagramEmbed = ({ url, className = "" }: InstagramEmbedProps) => {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  console.log('InstagramEmbed received URL:', url);

  const extractPostData = (url: string) => {
    // Check if url is valid
    if (!url || typeof url !== 'string') {
      console.log('Invalid URL provided:', url);
      return null;
    }

    // Support different Instagram URL formats
    const patterns = [
      /instagram\.com\/p\/([a-zA-Z0-9_-]+)/,
      /instagram\.com\/reel\/([a-zA-Z0-9_-]+)/,
      /instagram\.com\/stories\/([a-zA-Z0-9_.]+)\/([0-9]+)/,
    ];

    for (const pattern of patterns) {
      const match = url.match(pattern);
      if (match) {
        if (url.includes('/stories/')) {
          console.log('Stories post detected:', match[2], match[1]);
          return { type: 'stories', id: match[2], username: match[1] };
        } else if (url.includes('/reel/')) {
          console.log('Reel post detected:', match[1]);
          return { type: 'reel', id: match[1] };
        } else {
          console.log('Regular post detected:', match[1]);
          return { type: 'p', id: match[1] };
        }
      }
    }
    console.log('No pattern matched for URL:', url);
    return null;
  };

  const postData = extractPostData(url);
  
  if (!postData) {
    return (
      <div className={`bg-gradient-to-br from-purple-900/20 to-pink-900/20 border border-purple-500/20 rounded-lg p-6 flex flex-col items-center justify-center ${className}`}>
        <AlertCircle className="w-12 h-12 text-purple-400 mb-3" />
        <p className="text-gray-300 text-sm text-center mb-2">Invalid Instagram URL</p>
        <a 
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white rounded-lg transition-all duration-200"
        >
          <ExternalLink className="w-4 h-4" />
          View on Instagram
        </a>
      </div>
    );
  }

  // Use Instagram's embed iframe
  const embedUrl = `https://www.instagram.com/${postData.type}/${postData.id}/embed/`;

  return (
    <div className={`relative ${className}`}>
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-muted">
          <div className="animate-spin w-8 h-8 border-2 border-foreground border-t-transparent rounded-full" />
        </div>
      )}
      {hasError ? (
        <div className="flex flex-col items-center justify-center h-full bg-muted border border-foreground p-6">
          <AlertCircle className="w-10 h-10 text-muted-foreground mb-3" />
          <p className="text-muted-foreground text-sm text-center mb-3">Could not load embed</p>
          <a 
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2 bg-foreground text-background text-sm font-bold hover:opacity-90 transition-opacity"
          >
            <ExternalLink className="w-4 h-4" />
            View on Instagram
          </a>
        </div>
      ) : (
        <iframe
          src={embedUrl}
          className="w-full h-full border-0"
          allowTransparency
          scrolling="no"
          onLoad={() => setIsLoading(false)}
          onError={() => setHasError(true)}
        />
      )}
    </div>
  );
};
