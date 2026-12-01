import { ExternalLink } from 'lucide-react';

interface TikTokEmbedProps {
  url: string;
  className?: string;
}

export const TikTokEmbed = ({ url, className = "" }: TikTokEmbedProps) => {
  const extractVideoId = (url: string): string | null => {
    if (!url) return null;
    
    const patterns = [
      /tiktok\.com\/@[^/]+\/video\/(\d+)/,
      /tiktok\.com\/v\/(\d+)/,
      /vm\.tiktok\.com\/([a-zA-Z0-9]+)/
    ];
    
    for (const pattern of patterns) {
      const match = url.match(pattern);
      if (match) return match[1];
    }
    
    return null;
  };

  const videoId = extractVideoId(url);

  return (
    <div className={`bg-gradient-to-br from-pink-900/20 to-cyan-900/20 border border-pink-500/20 rounded-lg p-6 flex flex-col items-center justify-center ${className}`}>
      <div className="w-16 h-16 bg-gradient-to-br from-pink-500 to-cyan-400 rounded-xl flex items-center justify-center mb-4">
        <svg className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 448 512">
          <path d="M448,209.91a210.06,210.06,0,0,1-122.77-39.25V349.38A162.55,162.55,0,1,1,185,188.31V278.2a74.62,74.62,0,1,0,52.23,71.18V0l88,0a121.18,121.18,0,0,0,1.86,22.17h0A122.18,122.18,0,0,0,381,102.39a121.43,121.43,0,0,0,67,20.14Z"/>
        </svg>
      </div>
      <h3 className="text-lg font-semibold text-gray-200 mb-2">TikTok Video</h3>
      <p className="text-gray-400 text-sm text-center mb-4">
        TikTok content cannot be embedded directly due to security policies
      </p>
      <a 
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-pink-600 to-cyan-600 hover:from-pink-500 hover:to-cyan-500 text-white rounded-lg transition-all duration-200 transform hover:scale-105"
      >
        <ExternalLink className="w-4 h-4" />
        Watch on TikTok
      </a>
    </div>
  );
};