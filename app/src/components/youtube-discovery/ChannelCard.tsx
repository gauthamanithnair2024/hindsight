import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ExternalLink, Users, Video, Eye, Calendar } from 'lucide-react';
import { YouTubeChannel } from '@/services/youtubeNicheService';
import { formatNumber } from '@/utils/accountUtils';

interface ChannelCardProps {
  channel: YouTubeChannel;
}

export const ChannelCard: React.FC<ChannelCardProps> = ({ channel }) => {
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short'
    });
  };

  const getChannelUrl = () => {
    if (channel.customUrl) {
      return `https://youtube.com/${channel.customUrl}`;
    }
    return `https://youtube.com/channel/${channel.channelId}`;
  };

  return (
    <Card className="glass-card border-white/10 bg-black/20 hover:bg-black/30 transition-all duration-300 hover-scale group h-full">
      <CardContent className="p-4 h-full flex flex-col">
        <div className="flex gap-3 mb-3">
          {/* Channel Thumbnail */}
          <div className="flex-shrink-0">
            <img
              src={channel.thumbnail}
              alt={channel.title}
              className="w-12 h-12 sm:w-16 sm:h-16 rounded-full object-cover ring-2 ring-purple-500/30 transition-all duration-300 group-hover:ring-purple-400/50"
              loading="lazy"
            />
          </div>

          {/* Channel Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between mb-2">
              <h3 className="font-semibold text-white font-poppins text-sm sm:text-base leading-tight line-clamp-2 group-hover:text-purple-300 transition-colors">
                {channel.title}
              </h3>
              <Button
                size="sm"
                variant="ghost"
                className="text-gray-400 hover:text-white p-1 h-auto flex-shrink-0 ml-2"
                onClick={() => window.open(getChannelUrl(), '_blank')}
              >
                <ExternalLink className="h-3 w-3 sm:h-4 sm:w-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-2 mb-3">
          <div className="flex items-center gap-1 text-xs bg-purple-500/10 rounded p-1.5">
            <Users className="h-3 w-3 text-purple-400 flex-shrink-0" />
            <span className="text-gray-300 font-inter font-medium truncate">
              {formatNumber(channel.subscriberCount)}
            </span>
          </div>
          
          <div className="flex items-center gap-1 text-xs bg-cyan-500/10 rounded p-1.5">
            <Video className="h-3 w-3 text-cyan-400 flex-shrink-0" />
            <span className="text-gray-300 font-inter font-medium truncate">
              {formatNumber(channel.videoCount)}
            </span>
          </div>
          
          <div className="flex items-center gap-1 text-xs bg-green-500/10 rounded p-1.5">
            <Eye className="h-3 w-3 text-green-400 flex-shrink-0" />
            <span className="text-gray-300 font-inter font-medium truncate">
              {formatNumber(channel.estimatedAverageViews)}
            </span>
          </div>
          
          <div className="flex items-center gap-1 text-xs bg-orange-500/10 rounded p-1.5">
            <Calendar className="h-3 w-3 text-orange-400 flex-shrink-0" />
            <span className="text-gray-300 font-inter font-medium">
              {channel.channelAge}m
            </span>
          </div>
        </div>

        {/* Description */}
        {channel.description && (
          <p className="text-xs text-gray-400 line-clamp-3 mb-3 font-inter flex-1 leading-relaxed">
            {channel.description}
          </p>
        )}

        {/* Tags */}
        <div className="flex gap-1 flex-wrap mt-auto">
          {channel.country && (
            <Badge variant="secondary" className="text-xs bg-blue-500/20 text-blue-300 border-blue-500/30 px-2 py-1">
              {channel.country}
            </Badge>
          )}
          <Badge variant="secondary" className="text-xs bg-purple-500/20 text-purple-300 border-purple-500/30 px-2 py-1">
            {formatDate(channel.publishedAt)}
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
};