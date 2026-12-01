import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  History, 
  Calendar, 
  Users, 
  Eye, 
  TrendingUp,
  ExternalLink,
  Trash2
} from 'lucide-react';
import { format } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

import { Database } from '@/integrations/supabase/types';

type YouTubeDiscoveryRun = Database['public']['Tables']['youtube_discovery_runs']['Row'];

interface PreviousRunsProps {
  runs: YouTubeDiscoveryRun[] | undefined;
  isLoading: boolean;
  onRefresh: () => void;
  onLoadRun?: (run: YouTubeDiscoveryRun) => void;
}

export const PreviousRuns: React.FC<PreviousRunsProps> = ({
  runs,
  isLoading,
  onRefresh,
  onLoadRun
}) => {
  const handleDeleteRun = async (runId: string) => {
    try {
      const { error } = await supabase
        .from('youtube_discovery_runs')
        .delete()
        .eq('id', runId);

      if (error) throw error;

      toast.success('Run deleted successfully');
      onRefresh();
    } catch (error) {
      console.error('Error deleting run:', error);
      toast.error('Failed to delete run');
    }
  };

  const formatCredits = (apiUsage: any) => {
    if (!apiUsage || typeof apiUsage !== 'object') return 'N/A';
    const usage = apiUsage as { creditsUsed?: number };
    if (typeof usage.creditsUsed !== 'number') return 'N/A';
    return usage.creditsUsed.toLocaleString();
  };

  if (isLoading) {
    return (
      <Card className="glass-card border-white/10 bg-black/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-white font-inter">
            <History className="h-5 w-5" />
            Previous Searches
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="h-4 bg-white/10 rounded mb-2"></div>
                <div className="h-3 bg-white/5 rounded w-3/4"></div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!runs || runs.length === 0) {
    return (
      <Card className="glass-card border-white/10 bg-black/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-white font-inter">
            <History className="h-5 w-5" />
            Previous Searches
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-gray-400">
            <History className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="font-inter">No previous searches found</p>
            <p className="text-sm mt-2">Start searching to see your history here</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-card border-white/10 bg-black/20">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-white font-inter">
          <History className="h-5 w-5" />
          Previous Searches ({runs.length})
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[400px] pr-4">
          <div className="space-y-4">
            {runs.map((run) => (
              <div
                key={run.id}
                className="border border-white/10 rounded-lg p-4 bg-white/5 hover:bg-white/10 transition-colors"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <h4 className="font-semibold text-white font-inter mb-1">
                      {run.niche}
                    </h4>
                    <div className="flex items-center gap-2 text-sm text-gray-400 mb-2">
                      <Calendar className="h-4 w-4" />
                      {format(new Date(run.created_at), 'MMM d, yyyy HH:mm')}
                    </div>
                  </div>
                  <div className="flex gap-1">
                    {onLoadRun && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => onLoadRun(run)}
                        className="text-cyan-400 hover:text-cyan-300 hover:bg-cyan-400/10"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeleteRun(run.id)}
                      className="text-red-400 hover:text-red-300 hover:bg-red-400/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 mb-3">
                  <div className="flex items-center gap-2 text-sm">
                    <Users className="h-4 w-4 text-purple-400" />
                    <span className="text-gray-300">
                      {run.results_count.toLocaleString()} channels
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <TrendingUp className="h-4 w-4 text-green-400" />
                    <span className="text-gray-300">
                      {formatCredits(run.api_usage)} credits
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1">
                  {run.search_filters && typeof run.search_filters === 'object' && (
                    <>
                      {(run.search_filters as any).maxResults && (
                        <Badge variant="secondary" className="text-xs">
                          Max: {(run.search_filters as any).maxResults}
                        </Badge>
                      )}
                      {(run.search_filters as any).region && (
                        <Badge variant="secondary" className="text-xs">
                          {(run.search_filters as any).region}
                        </Badge>
                      )}
                      {(run.search_filters as any).language && (
                        <Badge variant="secondary" className="text-xs">
                          {(run.search_filters as any).language}
                        </Badge>
                      )}
                      {(run.search_filters as any).minAge && (
                        <Badge variant="secondary" className="text-xs">
                          Min Age: {(run.search_filters as any).minAge}
                        </Badge>
                      )}
                      {(run.search_filters as any).maxAge && (
                        <Badge variant="secondary" className="text-xs">
                          Max Age: {(run.search_filters as any).maxAge}
                        </Badge>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
};