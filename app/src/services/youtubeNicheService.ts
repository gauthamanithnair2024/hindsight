export interface YouTubeChannel {
  channelId: string;
  title: string;
  description: string;
  thumbnail: string;
  subscriberCount: number;
  videoCount: number;
  totalViews: number;
  estimatedAverageViews: number;
  channelAge: number;
  publishedAt: string;
  country: string;
  customUrl?: string;
}

export interface SearchFilters {
  maxResults: number;
  minAge?: number;
  maxAge?: number;
  region?: string;
  language?: string;
}

export interface SearchResponse {
  niche: string;
  totalFound: number;
  filteredCount: number;
  filters: SearchFilters;
  channels: YouTubeChannel[];
  allChannels: YouTubeChannel[];
  apiUsage: {
    creditsUsed: number;
    creditsRemaining: number;
  };
  pagination: {
    currentPage: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

export interface CreditEstimate {
  estimatedCredits: number;
  maxResults: number;
  niche: string;
}

class YouTubeNicheService {
  private baseUrl = import.meta.env.VITE_YT_NICHE_API_URL ?? 'http://localhost:8000';

  async healthCheck(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/health`);
      return response.ok;
    } catch (error) {
      console.error('Health check failed:', error);
      return false;
    }
  }

  async searchChannels(
    niche: string,
    filters: SearchFilters,
    page: number = 1
  ): Promise<SearchResponse> {
    const response = await fetch(`${this.baseUrl}/api/search-niche`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        niche,
        maxResults: filters.maxResults,
        minAge: filters.minAge,
        maxAge: filters.maxAge,
        region: filters.region,
        language: filters.language,
        page,
      }),
    });

    if (!response.ok) {
      throw new Error(`Search failed: ${response.statusText}`);
    }

    return response.json();
  }

  async estimateCredits(niche: string, maxResults: number): Promise<CreditEstimate> {
    const params = new URLSearchParams({
      niche,
      maxResults: maxResults.toString(),
    });

    const response = await fetch(`${this.baseUrl}/api/estimate-credits?${params}`);

    if (!response.ok) {
      throw new Error(`Credit estimation failed: ${response.statusText}`);
    }

    return response.json();
  }
}

export const youtubeNicheService = new YouTubeNicheService();