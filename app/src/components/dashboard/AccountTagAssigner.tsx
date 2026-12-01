
import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { X, Tag, Users } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import LoadingSpinner from '@/components/ui/loading';

interface Tag {
  id: string;
  name: string;
  color: string;
  tag_type?: string | null;
}

interface AccountTag {
  id: string;
  tag_id: string;
  tags: Tag;
}

interface AccountTagAssignerProps {
  accountId: string;
  accountUsername: string;
  isOpen: boolean;
  onClose: () => void;
  onTagsUpdated?: () => void;
}

export const AccountTagAssigner = ({ 
  accountId, 
  accountUsername, 
  isOpen, 
  onClose, 
  onTagsUpdated 
}: AccountTagAssignerProps) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedTagIds, setSelectedTagIds] = useState<Set<string>>(new Set());

  // Fetch user's tags
  const { data: allTags } = useQuery({
    queryKey: ['tags', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tags')
        .select('*')
        .eq('user_id', user?.id)
        .order('name');
      
      if (error) throw error;
      return data as Tag[];
    },
    enabled: !!user?.id && isOpen,
  });

  // Fetch account's current tags
  const { data: accountTags, isLoading } = useQuery({
    queryKey: ['account-tags', accountId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('account_tags')
        .select('id, tag_id, tags(id, name, color)')
        .eq('account_id', accountId);
      
      if (error) throw error;
      return data as AccountTag[];
    },
    enabled: !!accountId && isOpen,
  });

  // Update selectedTagIds when accountTags data is loaded
  useEffect(() => {
    if (accountTags) {
      const tagIds = new Set(accountTags.map(at => at.tag_id));
      setSelectedTagIds(tagIds);
    }
  }, [accountTags]);

  // Update account tags mutation
  const updateTagsMutation = useMutation({
    mutationFn: async (tagIds: string[]) => {
      // First, remove all existing tags for this account
      await supabase
        .from('account_tags')
        .delete()
        .eq('account_id', accountId);

      // Then, add the selected tags
      if (tagIds.length > 0) {
        const { error } = await supabase
          .from('account_tags')
          .insert(
            tagIds.map(tagId => ({
              account_id: accountId,
              tag_id: tagId
            }))
          );
        
        if (error) throw error;
      }
    },
    onSuccess: () => {
      // Invalidate all relevant queries to ensure UI is updated
      queryClient.invalidateQueries({ queryKey: ['account-tags'] });
      queryClient.invalidateQueries({ queryKey: ['account-tags-all'] });
      queryClient.invalidateQueries({ queryKey: ['social-accounts-with-data'] });
      queryClient.invalidateQueries({ queryKey: ['client-tags'] });
      queryClient.invalidateQueries({ queryKey: ['client-filtered-account-ids'] });
      
      toast({
        title: 'Tags updated',
        description: `Tags for @${accountUsername} have been updated successfully.`,
      });
      onTagsUpdated?.();
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: 'Error updating tags',
        description: error.message || 'Please try again.',
        variant: 'destructive',
      });
    },
  });

  const handleTagToggle = (tagId: string) => {
    const newSelectedTags = new Set(selectedTagIds);
    if (newSelectedTags.has(tagId)) {
      newSelectedTags.delete(tagId);
    } else {
      newSelectedTags.add(tagId);
    }
    setSelectedTagIds(newSelectedTags);
  };

  const handleSave = () => {
    updateTagsMutation.mutate(Array.from(selectedTagIds));
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="glass-effect border-white/20 max-w-md">
        <DialogHeader>
          <DialogTitle className="text-white font-poppins flex items-center gap-2">
            <Tag className="w-4 h-4 text-purple-400" />
            Assign Tags to @{accountUsername}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {isLoading ? (
            <LoadingSpinner variant="compact" size="sm" message="Loading tags..." showSpinner={false} />
          ) : allTags && allTags.length > 0 ? (
            <div className="space-y-3">
              <div className="text-sm text-gray-400 font-inter">
                Select tags to assign to this account:
              </div>
              {allTags.map((tag) => {
                const isClientTag = tag.tag_type === 'client';
                return (
                  <div key={tag.id} className="flex items-center space-x-3">
                    <Checkbox
                      id={tag.id}
                      checked={selectedTagIds.has(tag.id)}
                      onCheckedChange={() => handleTagToggle(tag.id)}
                    />
                    <label
                      htmlFor={tag.id}
                      className="flex items-center gap-2 cursor-pointer flex-1"
                    >
                      <Badge
                        variant="secondary"
                        style={{ 
                          backgroundColor: isClientTag ? 'rgba(168, 85, 247, 0.2)' : `${tag.color}20`, 
                          color: isClientTag ? '#a855f7' : tag.color, 
                          borderColor: isClientTag ? '#a855f7' : tag.color 
                        }}
                        className={`border ${isClientTag ? 'ring-1 ring-purple-500/50 font-medium' : ''}`}
                      >
                        {tag.name}
                        {isClientTag && (
                          <span className="ml-1.5 inline-flex items-center gap-1 text-xs opacity-90">
                            <Users className="w-3 h-3" />
                            client
                          </span>
                        )}
                      </Badge>
                    </label>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-gray-400 font-inter text-sm text-center py-4">
              No tags available. Create some tags first to assign them to accounts.
            </div>
          )}

          <div className="flex justify-end space-x-2 pt-4">
            <Button
              variant="ghost"
              onClick={onClose}
              className="text-gray-400 hover:text-white"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              className="neon-gradient hover:neon-gradient-hover text-white"
              disabled={updateTagsMutation.isPending || !allTags?.length}
            >
              Save Tags
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
