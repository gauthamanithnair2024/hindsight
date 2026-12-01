import React from 'react';
import { SidebarInset, SidebarTrigger } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { SearchForm } from '@/components/youtube-discovery/SearchForm';
import { SortingControls } from '@/components/youtube-discovery/SortingControls';
import { ResultsList } from '@/components/youtube-discovery/ResultsList';
import { PreviousRuns } from '@/components/youtube-discovery/PreviousRuns';
import { useYouTubeSearch } from '@/hooks/useYouTubeSearch';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, Wifi, WifiOff, Youtube } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { PageHeader } from '@/components/layout/PageHeader';

const YouTubeDiscovery: React.FC = () => {
  const {
    search,
    isSearching,
    searchError,
    searchResults,
    estimateSearchCredits,
    creditEstimate,
    isEstimating,
    processedChannels,
    sortConfig,
    updateSort,
    clientFilters,
    updateClientFilters,
    clearClientFilters,
    isHealthy,
    previousRuns,
    isLoadingRuns,
    refetchRuns,
    loadPreviousRun,
  } = useYouTubeSearch();

  return (
      <div className="min-h-screen flex w-full crypto-grid">
        <AppSidebar />
        <SidebarInset className="flex flex-col h-screen overflow-hidden">
          <PageHeader
            title="YouTube Channel Discovery"
            description="Discover YouTube channels in any niche with advanced filtering and sorting"
            icon={Youtube}
            variant="sticky"
            badge={isHealthy ? 'API Connected' : 'API Disconnected'}
          />

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-7xl mx-auto px-6 py-6">
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
              
              {/* Left Column - Search and Results */}
              <div className="xl:col-span-2 space-y-6">

          {/* API Health Warning */}
          {!isHealthy && (
            <Alert className="glass-card border-red-500/30 bg-red-500/10">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="text-red-300">
                The YouTube Discovery API is currently unavailable. Please try again later.
              </AlertDescription>
            </Alert>
          )}

          {/* Search Form */}
          <SearchForm
            onSearch={search}
            onEstimateCredits={estimateSearchCredits}
            isSearching={isSearching}
            isEstimating={isEstimating}
            creditEstimate={creditEstimate}
          />

          {/* Search Error */}
          {searchError && (
            <Alert className="glass-card border-red-500/30 bg-red-500/10">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription className="text-red-300">
                Search failed: {searchError instanceof Error ? searchError.message : 'Unknown error occurred'}
              </AlertDescription>
            </Alert>
          )}

          {/* API Usage Info */}
          {searchResults?.apiUsage && (
            <Card className="glass-card border-white/10 bg-black/20">
              <CardContent className="p-4">
                <div className="flex items-center justify-between text-sm">
                  <div className="text-gray-400 font-inter">
                    Search: <span className="text-white">{searchResults.niche}</span>
                  </div>
                  <div className="flex gap-4">
                    <div className="text-gray-400 font-inter">
                      Credits used: <span className="text-purple-300">{searchResults.apiUsage.creditsUsed}</span>
                    </div>
                    <div className="text-gray-400 font-inter">
                      Total found: <span className="text-cyan-300">{searchResults.totalFound}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Sorting & Filtering Controls */}
          {searchResults && (
            <SortingControls
              sortConfig={sortConfig}
              onSort={updateSort}
              clientFilters={clientFilters}
              onFiltersChange={updateClientFilters}
              onClearFilters={clearClientFilters}
              totalChannels={searchResults.allChannels?.length || 0}
              filteredChannels={processedChannels.length}
            />
          )}

                {/* Results */}
                <ResultsList
                  channels={processedChannels}
                  totalChannels={searchResults?.allChannels?.length || 0}
                  isLoading={isSearching}
                />
              </div>

              {/* Right Column - Previous Runs */}
              <div className="xl:col-span-1">
                <PreviousRuns
                  runs={previousRuns}
                  isLoading={isLoadingRuns}
                  onRefresh={refetchRuns}
                  onLoadRun={loadPreviousRun}
                />
              </div>

            </div>
          </div>
        </div>
        </SidebarInset>
      </div>
  );
};

export default YouTubeDiscovery;