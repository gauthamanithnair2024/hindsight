import { useState, useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { youtubeNicheService, type YouTubeChannel, type SearchFilters, type SearchResponse, type CreditEstimate } from '@/services/youtubeNicheService';
import { supabase } from '@/integrations/supabase/client';

export interface SortConfig {
  field: keyof YouTubeChannel;
  direction: 'asc' | 'desc';
}

export interface ClientFilters {
  minSubscribers?: number;
  maxSubscribers?: number;
  minViews?: number;
  maxViews?: number;
  minVideos?: number;
  maxVideos?: number;
}

export const useYouTubeSearch = () => {
  const [searchParams, setSearchParams] = useState<{
    niche: string;
    filters: SearchFilters;
    page: number;
  } | null>(null);
  
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    field: 'subscriberCount',
    direction: 'desc'
  });
  
  const [clientFilters, setClientFilters] = useState<ClientFilters>({});
  const [searchResults, setSearchResults] = useState<SearchResponse | null>(null);

  // Main search query
  const {
    data: searchData,
    isLoading: isSearching,
    error: searchError,
    refetch: executeSearch
  } = useQuery({
    queryKey: ['youtube-search', searchParams],
    queryFn: async () => {
      if (!searchParams) throw new Error('No search parameters');
      
      const result = await youtubeNicheService.searchChannels(
        searchParams.niche,
        searchParams.filters,
        searchParams.page
      );
      
      // Save to database
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        await supabase.from('youtube_discovery_runs').insert([{
          user_id: user.id,
          niche: searchParams.niche,
          search_filters: searchParams.filters as any,
          results_count: result.totalFound,
          channels_data: result.allChannels as any,
          api_usage: result.apiUsage as any
        }]);
      }
      
      setSearchResults(result);
      return result;
    },
    enabled: false // Manual trigger
  });

  // Previous runs query
  const {
    data: previousRuns,
    isLoading: isLoadingRuns,
    refetch: refetchRuns
  } = useQuery({
    queryKey: ['youtube-previous-runs'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('youtube_discovery_runs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20);

      if (error) throw error;
      return data;
    },
    enabled: true
  });

  // Credit estimation query
  const {
    data: creditEstimate,
    isLoading: isEstimating,
    refetch: estimateCredits
  } = useQuery({
    queryKey: ['credit-estimate'],
    queryFn: async () => {
      if (!searchParams) throw new Error('No search parameters for estimation');
      return youtubeNicheService.estimateCredits(
        searchParams.niche,
        searchParams.filters.maxResults
      );
    },
    enabled: false
  });

  // Health check query
  const { data: isHealthy } = useQuery({
    queryKey: ['health-check'],
    queryFn: () => youtubeNicheService.healthCheck(),
    refetchInterval: 300000, // Check every 5 minutes
  });

  const search = useCallback((niche: string, filters: SearchFilters, page: number = 1) => {
    setSearchParams({ niche, filters, page });
    executeSearch();
  }, [executeSearch]);

  const estimateSearchCredits = useCallback((niche: string, maxResults: number) => {
    setSearchParams({ niche, filters: { maxResults }, page: 1 });
    estimateCredits();
  }, [estimateCredits]);

  // Client-side sorting and filtering
  const processedChannels = useCallback(() => {
    if (!searchResults?.allChannels) return [];

    let channels = [...searchResults.allChannels];

    // Apply client-side filters
    if (clientFilters.minSubscribers !== undefined) {
      channels = channels.filter(ch => ch.subscriberCount >= clientFilters.minSubscribers!);
    }
    if (clientFilters.maxSubscribers !== undefined) {
      channels = channels.filter(ch => ch.subscriberCount <= clientFilters.maxSubscribers!);
    }
    if (clientFilters.minViews !== undefined) {
      channels = channels.filter(ch => ch.estimatedAverageViews >= clientFilters.minViews!);
    }
    if (clientFilters.maxViews !== undefined) {
      channels = channels.filter(ch => ch.estimatedAverageViews <= clientFilters.maxViews!);
    }
    if (clientFilters.minVideos !== undefined) {
      channels = channels.filter(ch => ch.videoCount >= clientFilters.minVideos!);
    }
    if (clientFilters.maxVideos !== undefined) {
      channels = channels.filter(ch => ch.videoCount <= clientFilters.maxVideos!);
    }

    // Apply sorting
    channels.sort((a, b) => {
      const aVal = a[sortConfig.field];
      const bVal = b[sortConfig.field];
      
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return sortConfig.direction === 'asc' ? aVal - bVal : bVal - aVal;
      }
      
      const aStr = String(aVal).toLowerCase();
      const bStr = String(bVal).toLowerCase();
      
      if (sortConfig.direction === 'asc') {
        return aStr < bStr ? -1 : aStr > bStr ? 1 : 0;
      } else {
        return aStr > bStr ? -1 : aStr < bStr ? 1 : 0;
      }
    });

    return channels;
  }, [searchResults?.allChannels, clientFilters, sortConfig]);

  const updateSort = useCallback((field: keyof YouTubeChannel, direction?: 'asc' | 'desc') => {
    setSortConfig(prev => ({
      field,
      direction: direction || (prev.field === field && prev.direction === 'desc' ? 'asc' : 'desc')
    }));
  }, []);

  const updateClientFilters = useCallback((filters: Partial<ClientFilters>) => {
    setClientFilters(prev => ({ ...prev, ...filters }));
  }, []);

  const clearClientFilters = useCallback(() => {
    setClientFilters({});
  }, []);

  const loadPreviousRun = useCallback((run: any) => {
    // Load the channels data from a previous run
    if (run.channels_data && Array.isArray(run.channels_data)) {
      const mockResponse: SearchResponse = {
        niche: run.niche,
        totalFound: run.results_count,
        filteredCount: run.results_count,
        filters: run.search_filters || {},
        channels: run.channels_data,
        allChannels: run.channels_data,
        apiUsage: run.api_usage || { creditsUsed: 0, creditsRemaining: 0 },
        pagination: {
          currentPage: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false
        }
      };
      setSearchResults(mockResponse);
    }
  }, []);

  return {
    // Search functionality
    search,
    isSearching,
    searchError,
    searchResults: searchData || searchResults,
    
    // Credit estimation
    estimateSearchCredits,
    creditEstimate,
    isEstimating,
    
    // Client-side processing
    processedChannels: processedChannels(),
    sortConfig,
    updateSort,
    clientFilters,
    updateClientFilters,
    clearClientFilters,
    
    // Health status
    isHealthy,

    // Previous runs
    previousRuns,
    isLoadingRuns,
    refetchRuns,
    loadPreviousRun
  };
};