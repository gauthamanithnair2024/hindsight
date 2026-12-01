
import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { AlertTriangle, ChevronDown } from 'lucide-react';
import { AccountData } from '@/types/accountTypes';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface PostsUnavailableWarningProps {
  account: AccountData;
}

export const PostsUnavailableWarning = ({ account }: PostsUnavailableWarningProps) => {
  const [isOpen, setIsOpen] = useState(false);

  const platform = account.platform || 'instagram';
  const platformUserId = account.platform_user_id;
  const currentData = platform === 'youtube' ? account.youtubeData
    : platform === 'tiktok' ? account.tiktokData
    : account.instagramData;

  const expectedPosts = currentData?.total_posts || 0;

  const { data: availablePosts = 0 } = useQuery({
    queryKey: ['posts-count', platform, platformUserId],
    queryFn: async () => {
      if (!platformUserId) return 0;

      const table = platform === 'youtube' ? 'youtube_posts'
        : platform === 'tiktok' ? 'tiktok_posts'
        : 'instagram_posts';

      const { count, error } = await supabase
        .from(table)
        .select('*', { count: 'exact', head: true })
        .eq('platform_user_id', platformUserId);

      if (error) {
        console.error('Error fetching post count:', error);
        return 0;
      }
      return count || 0;
    },
    enabled: !!platformUserId && expectedPosts > 0,
  });

  const missingPosts = expectedPosts - availablePosts;

  // Only show warning if missing posts is greater than 10% of expected posts
  if (missingPosts <= 0 || expectedPosts <= 0) return null;
  const missingPercentage = (missingPosts / expectedPosts) * 100;
  if (missingPercentage <= 10) return null;

  return (
    <Card className="glass-card border-amber-500/20 bg-amber-500/5 mb-4">
      <CardContent className="p-3">
        <Collapsible open={isOpen} onOpenChange={setIsOpen}>
          <CollapsibleTrigger className="flex items-center justify-between w-full text-left hover:bg-amber-500/10 rounded p-2 transition-colors">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-400 flex-shrink-0" />
              <span className="text-amber-400 font-medium text-sm">
                {missingPosts} posts unavailable
              </span>
            </div>
            <ChevronDown className={`h-4 w-4 text-amber-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="pt-3 pl-6">
              <p className="text-gray-300 text-sm mb-2">
                <span className="font-semibold text-amber-300">{missingPosts}</span> out of{' '}
                <span className="font-semibold">{expectedPosts}</span> posts are unavailable for analysis.
              </p>
              <p className="text-gray-400 text-xs">
                This is due to Instagram limiting our access to your complete post history. 
                Currently analyzing {availablePosts} posts.
              </p>
            </div>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  );
};
