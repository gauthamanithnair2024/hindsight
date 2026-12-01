import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Tag, Plus, X } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import LoadingSpinner from '@/components/ui/loading';

interface AdminTag {
  id: string;
  name: string;
  color: string;
  description: string | null;
}

interface ClientTagAssignerProps {
  clientId: string;
  clientName: string;
  trigger?: React.ReactNode;
}

export const ClientTagAssigner = ({ clientId, clientName, trigger }: ClientTagAssignerProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const queryClient = useQueryClient();

  // Fetch all admin tags
  const { data: adminTags } = useQuery({
    queryKey: ['admin-tags'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('admin_tags')
        .select('*')
        .order('name');

      if (error) throw error;
      return data as AdminTag[];
    }
  });

  // Fetch assigned tags for this client
  const { data: assignedTags, isLoading: assignedLoading } = useQuery({
    queryKey: ['client-assigned-tags', clientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('admin_client_tags')
        .select(`
          admin_tag_id,
          admin_tags (
            id,
            name,
            color,
            description
          )
        `)
        .eq('client_id', clientId);

      if (error) throw error;
      return data.map(item => item.admin_tags).filter(Boolean) as AdminTag[];
    }
  });

  // Assign tag mutation
  const assignTagMutation = useMutation({
    mutationFn: async (tagId: string) => {
      const { data, error } = await supabase
        .from('admin_client_tags')
        .insert([{
          admin_tag_id: tagId,
          client_id: clientId,
          assigned_by_admin_id: (await supabase.auth.getUser()).data.user?.id
        }]);

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['client-assigned-tags', clientId] });
      queryClient.invalidateQueries({ queryKey: ['admin-clients'] });
      toast({
        title: 'Tag assigned',
        description: 'Tag has been assigned to the client.',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error assigning tag',
        description: error.message,
        variant: 'destructive',
      });
    }
  });

  // Remove tag mutation
  const removeTagMutation = useMutation({
    mutationFn: async (tagId: string) => {
      const { error } = await supabase
        .from('admin_client_tags')
        .delete()
        .eq('admin_tag_id', tagId)
        .eq('client_id', clientId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['client-assigned-tags', clientId] });
      queryClient.invalidateQueries({ queryKey: ['admin-clients'] });
      toast({
        title: 'Tag removed',
        description: 'Tag has been removed from the client.',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error removing tag',
        description: error.message,
        variant: 'destructive',
      });
    }
  });

  const isTagAssigned = (tagId: string) => {
    return assignedTags?.some(tag => tag.id === tagId) || false;
  };

  const handleTagToggle = (tagId: string, isAssigned: boolean) => {
    if (isAssigned) {
      removeTagMutation.mutate(tagId);
    } else {
      assignTagMutation.mutate(tagId);
    }
  };

  const defaultTrigger = (
    <Button 
      variant="ghost" 
      size="sm"
      className="text-white/60 hover:text-white hover:bg-white/10"
    >
      <Tag className="h-4 w-4 mr-1" />
      Tags
    </Button>
  );

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {trigger || defaultTrigger}
      </DialogTrigger>
      <DialogContent className="max-w-2xl bg-gray-900 border-gray-700">
        <DialogHeader>
          <DialogTitle className="text-white text-xl flex items-center gap-2">
            <Tag className="h-5 w-5" />
            Manage Tags for {clientName}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Currently Assigned Tags */}
          {assignedTags && assignedTags.length > 0 && (
            <div>
              <h3 className="text-white text-lg font-medium mb-3">Currently Assigned Tags</h3>
              <div className="flex flex-wrap gap-2">
                {assignedTags.map((tag) => (
                  <Badge 
                    key={tag.id} 
                    className="text-white border-white/20 pr-1"
                    style={{ backgroundColor: tag.color }}
                  >
                    {tag.name}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleTagToggle(tag.id, true)}
                      className="ml-1 h-4 w-4 p-0 hover:bg-white/20"
                      disabled={removeTagMutation.isPending}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Available Tags */}
          <div>
            <h3 className="text-white text-lg font-medium mb-3">Available Tags</h3>
            {adminTags && adminTags.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 max-h-60 overflow-y-auto">
                {adminTags.map((tag) => {
                  const isAssigned = isTagAssigned(tag.id);
                  return (
                    <div key={tag.id} className="flex items-center space-x-3 bg-white/5 rounded-lg p-3 border border-white/10">
                      <Checkbox
                        checked={isAssigned}
                        onCheckedChange={(checked) => handleTagToggle(tag.id, !checked)}
                        disabled={assignTagMutation.isPending || removeTagMutation.isPending}
                      />
                      <Badge 
                        className="text-white border-white/20"
                        style={{ backgroundColor: tag.color }}
                      >
                        {tag.name}
                      </Badge>
                      {tag.description && (
                        <span className="text-white/60 text-sm flex-1">{tag.description}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-8">
                <Tag className="h-12 w-12 text-white/20 mx-auto mb-3" />
                <p className="text-white/60">No admin tags available.</p>
                <p className="text-white/40 text-sm">Create some tags first to assign to clients.</p>
              </div>
            )}
          </div>

          {assignedLoading && (
            <LoadingSpinner variant="compact" size="sm" message="Loading assigned tags..." showSpinner={true} />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};