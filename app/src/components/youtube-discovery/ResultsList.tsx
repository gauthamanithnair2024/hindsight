import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Download, Grid, List } from 'lucide-react';
import { YouTubeChannel } from '@/services/youtubeNicheService';
import { ChannelCard } from './ChannelCard';

interface ResultsListProps {
  channels: YouTubeChannel[];
  totalChannels: number;
  isLoading?: boolean;
}

export const ResultsList: React.FC<ResultsListProps> = ({
  channels,
  totalChannels,
  isLoading = false
}) => {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const exportToJSON = () => {
    const dataStr = JSON.stringify(channels, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    const exportFileDefaultName = `youtube-channels-${new Date().toISOString().split('T')[0]}.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  const exportToCSV = () => {
    const csvHeaders = [
      'Channel Name',
      'Channel URL',
      'Subscribers',
      'Video Count',
      'Average Views',
      'Channel Age (months)',
      'Country',
      'Created Date'
    ];

    const csvRows = channels.map(channel => [
      channel.title,
      channel.customUrl ? `https://youtube.com/${channel.customUrl}` : `https://youtube.com/channel/${channel.channelId}`,
      channel.subscriberCount,
      channel.videoCount,
      channel.estimatedAverageViews,
      channel.channelAge,
      channel.country || '',
      new Date(channel.publishedAt).toLocaleDateString()
    ]);

    const csvContent = [csvHeaders, ...csvRows]
      .map(row => row.map(field => `"${String(field).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const dataUri = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csvContent);
    const exportFileDefaultName = `youtube-channels-${new Date().toISOString().split('T')[0]}.csv`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  if (isLoading) {
    return (
      <Card className="glass-card border-white/10 bg-black/20">
        <CardContent className="p-8 text-center">
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-white/20 rounded w-1/3 mx-auto"></div>
            <div className="h-4 bg-white/20 rounded w-1/2 mx-auto"></div>
            <div className="h-4 bg-white/20 rounded w-1/4 mx-auto"></div>
          </div>
          <p className="text-gray-400 font-inter mt-4">Searching for channels...</p>
        </CardContent>
      </Card>
    );
  }

  if (channels.length === 0) {
    return (
      <Card className="glass-card border-white/10 bg-black/20">
        <CardContent className="p-8 text-center">
          <p className="text-gray-400 font-inter text-lg">No channels found matching your criteria.</p>
          <p className="text-gray-500 font-inter text-sm mt-2">Try adjusting your search terms or filters.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-card border-white/10 bg-black/20">
      {/* Sticky Header */}
      <CardHeader className="sticky top-0 z-10 bg-black/40 backdrop-blur-sm border-b border-white/10">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <CardTitle className="text-white font-poppins text-lg">
              Search Results
            </CardTitle>
            <Badge variant="secondary" className="bg-purple-500/20 text-purple-300 border-purple-500/30">
              {channels.length} channels
            </Badge>
          </div>
          
          <div className="flex items-center gap-2 flex-wrap">
            {/* View Mode Toggle */}
            <div className="flex rounded-lg glass-card border-white/20 overflow-hidden">
              <Button
                size="sm"
                variant={viewMode === 'grid' ? 'default' : 'ghost'}
                onClick={() => setViewMode('grid')}
                className={`rounded-none text-xs px-2 ${viewMode === 'grid' ? 'bg-purple-600' : 'text-gray-400 hover:text-white'}`}
              >
                <Grid className="h-4 w-4" />
              </Button>
              <Button
                size="sm"
                variant={viewMode === 'list' ? 'default' : 'ghost'}
                onClick={() => setViewMode('list')}
                className={`rounded-none text-xs px-2 ${viewMode === 'list' ? 'bg-purple-600' : 'text-gray-400 hover:text-white'}`}
              >
                <List className="h-4 w-4" />
              </Button>
            </div>

            {/* Export Buttons */}
            <Button
              size="sm"
              variant="outline"
              onClick={exportToCSV}
              className="glass-card border-white/20 text-white hover:bg-white/10 text-xs px-2"
            >
              <Download className="h-3 w-3 mr-1" />
              <span className="hidden sm:inline">CSV</span>
            </Button>
            
            <Button
              size="sm"
              variant="outline"
              onClick={exportToJSON}
              className="glass-card border-white/20 text-white hover:bg-white/10 text-xs px-2"
            >
              <Download className="h-3 w-3 mr-1" />
              <span className="hidden sm:inline">JSON</span>
            </Button>
          </div>
        </div>
      </CardHeader>
      
      {/* Scrollable Content */}
      <CardContent className="p-4 max-h-[calc(100vh-16rem)] overflow-y-auto">
        <div className={`
          ${viewMode === 'grid' 
            ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4' 
            : 'space-y-3'
          }
        `}>
          {channels.map((channel, index) => (
            <div key={channel.channelId} className="animate-fade-in" style={{ animationDelay: `${index * 50}ms` }}>
              <ChannelCard channel={channel} />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};