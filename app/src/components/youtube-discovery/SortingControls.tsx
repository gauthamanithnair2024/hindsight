import React from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowUpDown, ArrowUp, ArrowDown, Filter, X } from 'lucide-react';
import { SortConfig, ClientFilters } from '@/hooks/useYouTubeSearch';
import { YouTubeChannel } from '@/services/youtubeNicheService';

interface SortingControlsProps {
  sortConfig: SortConfig;
  onSort: (field: keyof YouTubeChannel, direction?: 'asc' | 'desc') => void;
  clientFilters: ClientFilters;
  onFiltersChange: (filters: Partial<ClientFilters>) => void;
  onClearFilters: () => void;
  totalChannels: number;
  filteredChannels: number;
}

export const SortingControls: React.FC<SortingControlsProps> = ({
  sortConfig,
  onSort,
  clientFilters,
  onFiltersChange,
  onClearFilters,
  totalChannels,
  filteredChannels
}) => {
  const sortOptions = [
    { value: 'subscriberCount', label: 'Subscribers' },
    { value: 'videoCount', label: 'Video Count' },
    { value: 'estimatedAverageViews', label: 'Average Views' },
    { value: 'channelAge', label: 'Channel Age' },
    { value: 'title', label: 'Channel Name' },
  ] as const;

  const getSortIcon = (field: keyof YouTubeChannel) => {
    if (sortConfig.field !== field) return <ArrowUpDown className="h-4 w-4" />;
    return sortConfig.direction === 'asc' ? 
      <ArrowUp className="h-4 w-4 text-purple-400" /> : 
      <ArrowDown className="h-4 w-4 text-purple-400" />;
  };

  const hasActiveFilters = Object.values(clientFilters).some(value => value !== undefined);

  return (
    <Card className="glass-card border-white/10 bg-black/20">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-white font-poppins text-lg">
            Sort & Filter
          </CardTitle>
          <div className="text-sm text-gray-400 font-inter">
            {filteredChannels !== totalChannels ? (
              <>Showing {filteredChannels} of {totalChannels} channels</>
            ) : (
              <>{totalChannels} channels found</>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Sorting Controls */}
        <div className="space-y-3">
          <Label className="text-gray-300 font-inter text-sm">Sort by</Label>
          <div className="flex gap-2 flex-wrap">
            {sortOptions.map((option) => (
              <Button
                key={option.value}
                size="sm"
                variant={sortConfig.field === option.value ? "default" : "outline"}
                onClick={() => onSort(option.value)}
                className={`
                  ${sortConfig.field === option.value 
                    ? 'neon-gradient text-white' 
                    : 'glass-card border-white/20 text-gray-300 hover:text-white hover:bg-white/10'
                  }
                `}
              >
                {getSortIcon(option.value)}
                <span className="ml-2">{option.label}</span>
              </Button>
            ))}
          </div>
        </div>

        {/* Filtering Controls */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Label className="text-gray-300 font-inter text-sm">Filters</Label>
            {hasActiveFilters && (
              <Button
                size="sm"
                variant="ghost"
                onClick={onClearFilters}
                className="text-gray-400 hover:text-white p-1 h-auto"
              >
                <X className="h-4 w-4 mr-1" />
                Clear
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Subscriber Range */}
            <div className="space-y-2">
              <Label className="text-gray-400 font-inter text-xs">Subscribers</Label>
              <div className="flex gap-2">
                <Input
                  type="number"
                  placeholder="Min"
                  value={clientFilters.minSubscribers || ''}
                  onChange={(e) => onFiltersChange({ 
                    minSubscribers: e.target.value ? parseInt(e.target.value) : undefined 
                  })}
                  className="glass-card border-white/20 bg-black/30 text-white placeholder:text-gray-500 text-sm"
                />
                <Input
                  type="number"
                  placeholder="Max"
                  value={clientFilters.maxSubscribers || ''}
                  onChange={(e) => onFiltersChange({ 
                    maxSubscribers: e.target.value ? parseInt(e.target.value) : undefined 
                  })}
                  className="glass-card border-white/20 bg-black/30 text-white placeholder:text-gray-500 text-sm"
                />
              </div>
            </div>

            {/* Views Range */}
            <div className="space-y-2">
              <Label className="text-gray-400 font-inter text-xs">Avg Views</Label>
              <div className="flex gap-2">
                <Input
                  type="number"
                  placeholder="Min"
                  value={clientFilters.minViews || ''}
                  onChange={(e) => onFiltersChange({ 
                    minViews: e.target.value ? parseInt(e.target.value) : undefined 
                  })}
                  className="glass-card border-white/20 bg-black/30 text-white placeholder:text-gray-500 text-sm"
                />
                <Input
                  type="number"
                  placeholder="Max"
                  value={clientFilters.maxViews || ''}
                  onChange={(e) => onFiltersChange({ 
                    maxViews: e.target.value ? parseInt(e.target.value) : undefined 
                  })}
                  className="glass-card border-white/20 bg-black/30 text-white placeholder:text-gray-500 text-sm"
                />
              </div>
            </div>

            {/* Video Count Range */}
            <div className="space-y-2">
              <Label className="text-gray-400 font-inter text-xs">Video Count</Label>
              <div className="flex gap-2">
                <Input
                  type="number"
                  placeholder="Min"
                  value={clientFilters.minVideos || ''}
                  onChange={(e) => onFiltersChange({ 
                    minVideos: e.target.value ? parseInt(e.target.value) : undefined 
                  })}
                  className="glass-card border-white/20 bg-black/30 text-white placeholder:text-gray-500 text-sm"
                />
                <Input
                  type="number"
                  placeholder="Max"
                  value={clientFilters.maxVideos || ''}
                  onChange={(e) => onFiltersChange({ 
                    maxVideos: e.target.value ? parseInt(e.target.value) : undefined 
                  })}
                  className="glass-card border-white/20 bg-black/30 text-white placeholder:text-gray-500 text-sm"
                />
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};