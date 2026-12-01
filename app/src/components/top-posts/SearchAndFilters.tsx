import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuCheckboxItem, DropdownMenuTrigger, DropdownMenuSeparator, DropdownMenuLabel } from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { 
  Search, 
  Filter, 
  Calendar as CalendarIcon, 
  X, 
  Settings2,
  TrendingUp,
  Eye,
  Heart,
  MessageCircle,
  Play,
  Instagram,
  Youtube
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

interface SearchAndFiltersProps {
  searchTerm: string;
  setSearchTerm: (value: string) => void;
  selectedPlatforms: string[];
  selectedAccounts: string[];
  selectedTags: string[];
  accounts: any[];
  tags: any[];
  timePeriod: string;
  customDateRange: { from?: Date; to?: Date };
  setCustomDateRange: (range: { from?: Date; to?: Date }) => void;
  minViews: number;
  setMinViews: (views: number) => void;
  minLikes: number;
  setMinLikes: (likes: number) => void;
  contentTypes: string[];
  setContentTypes: (types: string[]) => void;
  sortBy: string;
  sortOrder: string;
  postsLimit: number;
  totalMatchingPosts: number;
  currentlyShowing: number;
  isLoading: boolean;
  onPlatformToggle: (platform: string) => void;
  onAccountToggle: (accountId: string) => void;
  onTagToggle: (tagId: string) => void;
  onTimePeriodChange: (period: string) => void;
  onSortChange: (sortBy: string, sortOrder: string) => void;
  onPostsLimitChange: (limit: number) => void;
  onLoadPosts: () => void;
  onClearAllFilters: () => void;
  hasLoadedPosts: boolean;
}

export const SearchAndFilters: React.FC<SearchAndFiltersProps> = ({
  searchTerm,
  setSearchTerm,
  selectedPlatforms,
  selectedAccounts,
  selectedTags,
  accounts,
  tags,
  timePeriod,
  customDateRange,
  setCustomDateRange,
  minViews,
  setMinViews,
  minLikes,
  setMinLikes,
  contentTypes,
  setContentTypes,
  sortBy,
  sortOrder,
  postsLimit,
  totalMatchingPosts,
  currentlyShowing,
  isLoading,
  onPlatformToggle,
  onAccountToggle,
  onTagToggle,
  onTimePeriodChange,
  onSortChange,
  onPostsLimitChange,
  onLoadPosts,
  onClearAllFilters,
  hasLoadedPosts
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showCustomDate, setShowCustomDate] = useState(false);

  const platformOptions = [
    { value: 'instagram', label: 'Instagram', icon: <Instagram className="h-4 w-4" /> },
    { value: 'youtube', label: 'YouTube', icon: <Youtube className="h-4 w-4" /> },
    { value: 'tiktok', label: 'TikTok', icon: '🎵' }
  ];

  const timePeriodOptions = [
    { value: 'week', label: 'Last Week' },
    { value: 'month', label: 'Last Month' },
    { value: '3months', label: 'Last 3 Months' },
    { value: '6months', label: 'Last 6 Months' },
    { value: 'year', label: 'Last Year' },
    { value: 'all', label: 'All Time' },
    { value: 'custom', label: 'Custom Range' }
  ];

  const sortOptions = [
    { value: 'views', label: 'Views' },
    { value: 'likes', label: 'Likes' },
    { value: 'comments', label: 'Comments' },
    { value: 'engagement', label: 'Engagement' },
    { value: 'date', label: 'Date' }
  ];

  const postsLimitOptions = [
    { value: 10, label: '10 posts' },
    { value: 25, label: '25 posts' },
    { value: 50, label: '50 posts' },
    { value: 100, label: '100 posts (max)' }
  ];

  const contentTypeOptions = [
    { value: 'video', label: 'Videos' },
    { value: 'image', label: 'Images' },
    { value: 'short', label: 'Short Videos' },
    { value: 'long', label: 'Long Videos' }
  ];

  const handleContentTypeToggle = (type: string) => {
    const newTypes = contentTypes.includes(type)
      ? contentTypes.filter(t => t !== type)
      : [...contentTypes, type];
    setContentTypes(newTypes);
  };

  const activeFiltersCount = 
    selectedPlatforms.length + 
    selectedAccounts.length + 
    selectedTags.length +
    (timePeriod !== 'all' ? 1 : 0) +
    (minViews > 0 ? 1 : 0) +
    (minLikes > 0 ? 1 : 0) +
    contentTypes.length +
    (searchTerm.length > 0 ? 1 : 0);

  return (
    <Card className="w-full">
      <CardContent className="p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              <h3 className="text-lg font-semibold">Post Analysis</h3>
            </div>
            {activeFiltersCount > 0 && (
              <Badge variant="secondary" className="bg-primary/10 text-primary">
                {activeFiltersCount} Filter{activeFiltersCount !== 1 ? 's' : ''} Active
              </Badge>
            )}
          </div>
          <div className="text-sm text-muted-foreground">
            {hasLoadedPosts ? (
              <>Showing {currentlyShowing} of {totalMatchingPosts} posts</>
            ) : (
              <>{totalMatchingPosts} posts available</>
            )}
          </div>
        </div>

        {/* Search */}
        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
          <Input
            placeholder="Search posts by caption, title, or username..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Primary Filters Row */}
        <div className="flex flex-wrap gap-4 mb-4">
          {/* Platform Filter */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <Filter className="h-4 w-4 mr-2" />
                Platforms {selectedPlatforms.length > 0 && `(${selectedPlatforms.length})`}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuLabel>Select Platforms</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {platformOptions.map((platform) => (
                <DropdownMenuCheckboxItem
                  key={platform.value}
                  checked={selectedPlatforms.includes(platform.value)}
                  onCheckedChange={() => onPlatformToggle(platform.value)}
                >
                  <span className="mr-2">{platform.icon}</span>
                  {platform.label}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Time Period */}
          <Select value={timePeriod} onValueChange={onTimePeriodChange}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Time period" />
            </SelectTrigger>
            <SelectContent>
              {timePeriodOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Sorting */}
          <Select 
            value={`${sortBy}-${sortOrder}`} 
            onValueChange={(value) => {
              const [newSortBy, newSortOrder] = value.split('-');
              onSortChange(newSortBy, newSortOrder);
            }}
          >
            <SelectTrigger className="w-40">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              {sortOptions.map((option) => (
                <div key={option.value}>
                  <SelectItem value={`${option.value}-desc`}>
                    {option.label} (High to Low)
                  </SelectItem>
                  <SelectItem value={`${option.value}-asc`}>
                    {option.label} (Low to High)
                  </SelectItem>
                </div>
              ))}
            </SelectContent>
          </Select>

          {/* Posts Limit */}
          <Select 
            value={postsLimit.toString()} 
            onValueChange={(value) => onPostsLimitChange(parseInt(value))}
          >
            <SelectTrigger className="w-32">
              <SelectValue placeholder="Limit" />
            </SelectTrigger>
            <SelectContent>
              {postsLimitOptions.map((option) => (
                <SelectItem key={option.value} value={option.value.toString()}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Advanced Filters Toggle */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowAdvanced(!showAdvanced)}
          >
            <Settings2 className="h-4 w-4 mr-2" />
            Advanced
          </Button>

          {/* Clear All */}
          {activeFiltersCount > 0 && (
            <Button variant="outline" size="sm" onClick={onClearAllFilters}>
              <X className="h-4 w-4 mr-2" />
              Clear All
            </Button>
          )}
        </div>

        {/* Custom Date Range */}
        {timePeriod === 'custom' && (
          <div className="mb-4 p-4 border rounded-lg">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium">From:</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-[240px] justify-start text-left font-normal",
                        !customDateRange.from && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {customDateRange.from ? format(customDateRange.from, "PPP") : "Pick a date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={customDateRange.from}
                      onSelect={(date) => setCustomDateRange({ ...customDateRange, from: date })}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium">To:</label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-[240px] justify-start text-left font-normal",
                        !customDateRange.to && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {customDateRange.to ? format(customDateRange.to, "PPP") : "Pick a date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={customDateRange.to}
                      onSelect={(date) => setCustomDateRange({ ...customDateRange, to: date })}
                      initialFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>
          </div>
        )}

        {/* Advanced Filters */}
        {showAdvanced && (
          <div className="space-y-4 p-4 border rounded-lg mb-4">
            <h4 className="font-medium">Advanced Filters</h4>
            
            {/* Performance Thresholds */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  <Eye className="inline h-4 w-4 mr-1" />
                  Minimum Views
                </label>
                <Input
                  type="number"
                  value={minViews}
                  onChange={(e) => setMinViews(Number(e.target.value))}
                  placeholder="0"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">
                  <Heart className="inline h-4 w-4 mr-1" />
                  Minimum Likes
                </label>
                <Input
                  type="number"
                  value={minLikes}
                  onChange={(e) => setMinLikes(Number(e.target.value))}
                  placeholder="0"
                />
              </div>
            </div>

            {/* Content Types */}
            <div>
              <label className="block text-sm font-medium mb-2">Content Types</label>
              <div className="flex flex-wrap gap-2">
                {contentTypeOptions.map((type) => (
                  <div key={type.value} className="flex items-center space-x-2">
                    <Checkbox
                      id={type.value}
                      checked={contentTypes.includes(type.value)}
                      onCheckedChange={() => handleContentTypeToggle(type.value)}
                    />
                    <label htmlFor={type.value} className="text-sm">
                      {type.label}
                    </label>
                  </div>
                ))}
              </div>
            </div>

            {/* Account Selection */}
            {accounts.length > 0 && (
              <div>
                <label className="block text-sm font-medium mb-2">
                  Specific Accounts ({selectedAccounts.length} selected)
                </label>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="w-full justify-start">
                      {selectedAccounts.length === 0 
                        ? "All accounts"
                        : `${selectedAccounts.length} account(s) selected`
                      }
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-80">
                    <DropdownMenuLabel>Select Accounts</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {accounts.map((account) => (
                      <DropdownMenuCheckboxItem
                        key={account.platform_user_id}
                        checked={selectedAccounts.includes(account.platform_user_id)}
                        onCheckedChange={() => onAccountToggle(account.platform_user_id)}
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-xs">
                            {account.platform === 'instagram' ? '📸' : 
                             account.platform === 'youtube' ? '▶️' : '🎵'}
                          </span>
                          <span className="font-medium">{account.username}</span>
                          <span className="text-xs text-muted-foreground">
                            ({account.follower_count?.toLocaleString()} followers)
                          </span>
                        </div>
                      </DropdownMenuCheckboxItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}

            {/* Tag Selection */}
            {tags.length > 0 && (
              <div>
                <label className="block text-sm font-medium mb-2">
                  Filter by Tags ({selectedTags.length} selected)
                </label>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="w-full justify-start">
                      {selectedTags.length === 0 
                        ? "All tags"
                        : `${selectedTags.length} tag(s) selected`
                      }
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-80 max-h-96 overflow-y-auto">
                    <DropdownMenuLabel>Select Tags</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {tags.map((tag) => (
                      <DropdownMenuCheckboxItem
                        key={tag.id}
                        checked={selectedTags.includes(tag.id)}
                        onCheckedChange={() => onTagToggle(tag.id)}
                      >
                        <div className="flex items-center gap-2">
                          <div 
                            className="w-3 h-3 rounded-full border"
                            style={{ backgroundColor: tag.color }}
                          />
                          <span className="font-medium">{tag.name}</span>
                        </div>
                      </DropdownMenuCheckboxItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}
          </div>
        )}

        {/* Active Filters Display */}
        {activeFiltersCount > 0 && (
          <div className="flex flex-wrap gap-2 mb-4">
            {selectedPlatforms.map((platform) => (
              <Badge key={platform} variant="secondary" className="gap-1">
                {platformOptions.find(p => p.value === platform)?.icon}
                {platformOptions.find(p => p.value === platform)?.label}
                <X 
                  className="h-3 w-3 cursor-pointer" 
                  onClick={() => onPlatformToggle(platform)}
                />
              </Badge>
            ))}
            {timePeriod !== 'all' && (
              <Badge variant="secondary" className="gap-1">
                {timePeriodOptions.find(t => t.value === timePeriod)?.label}
                <X 
                  className="h-3 w-3 cursor-pointer" 
                  onClick={() => onTimePeriodChange('all')}
                />
              </Badge>
            )}
            {minViews > 0 && (
              <Badge variant="secondary" className="gap-1">
                Min {minViews.toLocaleString()} views
                <X 
                  className="h-3 w-3 cursor-pointer" 
                  onClick={() => setMinViews(0)}
                />
              </Badge>
            )}
            {minLikes > 0 && (
              <Badge variant="secondary" className="gap-1">
                Min {minLikes.toLocaleString()} likes
                <X 
                  className="h-3 w-3 cursor-pointer" 
                  onClick={() => setMinLikes(0)}
                />
              </Badge>
            )}
            {contentTypes.map((type) => (
              <Badge key={type} variant="secondary" className="gap-1">
                {contentTypeOptions.find(t => t.value === type)?.label}
                <X 
                  className="h-3 w-3 cursor-pointer" 
                  onClick={() => handleContentTypeToggle(type)}
                />
              </Badge>
            ))}
            {selectedTags.map((tagId) => (
              <Badge key={tagId} variant="secondary" className="gap-1">
                <div 
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: tags.find(t => t.id === tagId)?.color }}
                />
                {tags.find(t => t.id === tagId)?.name}
                <X 
                  className="h-3 w-3 cursor-pointer" 
                  onClick={() => onTagToggle(tagId)}
                />
              </Badge>
            ))}
          </div>
        )}

        {/* Load Posts Button */}
        <div className="flex items-center justify-between">
          <div className="text-sm text-muted-foreground">
            {hasLoadedPosts ? (
              "Data loaded. Adjust filters above to refine results."
            ) : (
              "Configure your filters and click Load Posts to analyze your content."
            )}
          </div>
          <Button 
            onClick={onLoadPosts}
            disabled={isLoading}
            size="sm"
            className="ml-4"
          >
            {isLoading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                Loading...
              </>
            ) : hasLoadedPosts ? (
              'Refresh Posts'
            ) : (
              'Load Posts'
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};