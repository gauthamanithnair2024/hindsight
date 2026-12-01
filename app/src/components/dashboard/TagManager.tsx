
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus, X, Edit2, Trash2, Tag } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';
import { HexagonIcon } from '@/components/ui/HexagonIcon';

interface Tag {
  id: string;
  name: string;
  color: string;
  created_at: string;
  tag_type?: string | null;
}

interface TagManagerProps {
  onTagsChange?: () => void;
}

const PRESET_COLORS = [
  '#6366f1', '#8b5cf6', '#ec4899', '#ef4444', '#f97316',
  '#eab308', '#22c55e', '#10b981', '#06b6d4', '#3b82f6'
];

/** Platform tags are auto-created by the system and must not be edited or deleted. */
const PLATFORM_TAG_NAMES = ['Instagram', 'YouTube', 'TikTok'];

const isPlatformTag = (tag: Tag) => PLATFORM_TAG_NAMES.includes(tag.name);

export const TagManager = ({ onTagsChange }: TagManagerProps) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTag, setEditingTag] = useState<Tag | null>(null);
  const [tagName, setTagName] = useState('');
  const [selectedColor, setSelectedColor] = useState(PRESET_COLORS[0]);

  // Fetch user's tags
  const { data: tags, isLoading } = useQuery({
    queryKey: ['tags', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tags')
        .select('*')
        .eq('user_id', user?.id)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as Tag[];
    },
    enabled: !!user?.id,
  });

  // Create tag mutation
  const createTagMutation = useMutation({
    mutationFn: async ({ name, color, tagType }: { name: string; color: string; tagType?: string | null }) => {
      const { data, error } = await supabase
        .from('tags')
        .insert({
          user_id: user?.id,
          name: name.trim(),
          color,
          tag_type: tagType ?? null
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tags'] });
      queryClient.invalidateQueries({ queryKey: ['client-tags'] });
      toast({
        title: 'Tag created',
        description: 'Your new tag has been created successfully.',
      });
      handleCloseDialog();
      onTagsChange?.();
    },
    onError: (error: any) => {
      toast({
        title: 'Error creating tag',
        description: error.message || 'Please try again.',
        variant: 'destructive',
      });
    },
  });

  // Update tag mutation
  const updateTagMutation = useMutation({
    mutationFn: async ({ id, name, color, tagType }: { id: string; name: string; color: string; tagType?: string | null }) => {
      const { data, error } = await supabase
        .from('tags')
        .update({ name: name.trim(), color, tag_type: tagType ?? null })
        .eq('id', id)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tags'] });
      queryClient.invalidateQueries({ queryKey: ['client-tags'] });
      toast({
        title: 'Tag updated',
        description: 'Your tag has been updated successfully.',
      });
      handleCloseDialog();
      onTagsChange?.();
    },
    onError: (error: any) => {
      toast({
        title: 'Error updating tag',
        description: error.message || 'Please try again.',
        variant: 'destructive',
      });
    },
  });

  // Delete tag mutation
  const deleteTagMutation = useMutation({
    mutationFn: async (tagId: string) => {
      const { error } = await supabase
        .from('tags')
        .delete()
        .eq('id', tagId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tags'] });
      queryClient.invalidateQueries({ queryKey: ['client-tags'] });
      toast({
        title: 'Tag deleted',
        description: 'Your tag has been deleted successfully.',
      });
      onTagsChange?.();
    },
    onError: (error: any) => {
      toast({
        title: 'Error deleting tag',
        description: error.message || 'Please try again.',
        variant: 'destructive',
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tagName.trim()) return;

    // Client tags can only be created via the sidebar client dropdown; never set tag_type here
    const tagType = editingTag ? (editingTag.tag_type ?? null) : null;
    if (editingTag) {
      updateTagMutation.mutate({
        id: editingTag.id,
        name: tagName,
        color: selectedColor,
        tagType
      });
    } else {
      createTagMutation.mutate({
        name: tagName,
        color: selectedColor,
        tagType: null
      });
    }
  };

  const handleEdit = (tag: Tag) => {
    if (isPlatformTag(tag)) return;
    setEditingTag(tag);
    setTagName(tag.name);
    setSelectedColor(tag.color);
    setIsDialogOpen(true);
  };

  const handleDelete = (tagId: string) => {
    const tag = tags?.find((t) => t.id === tagId);
    if (tag && isPlatformTag(tag)) return;
    deleteTagMutation.mutate(tagId);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingTag(null);
    setTagName('');
    setSelectedColor(PRESET_COLORS[0]);
  };

  const displayTags = (tags ?? []).filter((tag) => !isPlatformTag(tag) && tag.tag_type !== 'client');

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
          <Tag className="w-4 h-4 text-primary" />
          Manage Tags ({displayTags.length})
        </h3>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="border-2 border-foreground bg-primary text-primary-foreground font-bold shadow-brutal-sm hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none transition-all">
              <Plus className="w-4 h-4 mr-2" />
              Add Tag
            </Button>
          </DialogTrigger>
          <DialogContent className="border-2 border-foreground bg-card shadow-brutal">
            <DialogHeader>
              <DialogTitle className="text-foreground">
                {editingTag ? 'Edit Tag' : 'Create New Tag'}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-muted-foreground text-sm font-medium mb-2">
                  Tag Name
                </label>
                <Input
                  value={tagName}
                  onChange={(e) => setTagName(e.target.value)}
                  placeholder="Enter tag name..."
                  className="border-2 border-foreground"
                  maxLength={50}
                  required
                />
              </div>
              <p className="text-xs text-muted-foreground">
                To add a client tag, use the client dropdown in the sidebar and choose &quot;Add client&quot;.
              </p>
              <div>
                <label className="block text-muted-foreground text-sm font-medium mb-2">
                  Color
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {PRESET_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      className={`w-8 h-8 rounded-full border-2 transition-all ${
                        selectedColor === color 
                          ? 'border-foreground scale-110' 
                          : 'border-border hover:border-muted-foreground'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>
              <div className="flex justify-end space-x-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCloseDialog}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="border-2 border-foreground bg-primary text-primary-foreground font-bold"
                  disabled={createTagMutation.isPending || updateTagMutation.isPending}
                >
                  {editingTag ? 'Update' : 'Create'} Tag
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Tags List — only show custom tags; platform and client tags are managed elsewhere */}
      <div className="space-y-2">
        {isLoading ? (
          <div className="text-muted-foreground">Loading tags...</div>
        ) : displayTags.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {displayTags.map((tag) => (
                <div
                  key={tag.id}
                  className="p-2 rounded-lg border-2 border-border bg-card flex items-center gap-2 group"
                >
                  <Badge
                    variant="secondary"
                    style={{ backgroundColor: `${tag.color}20`, color: tag.color, borderColor: tag.color }}
                    className="border"
                  >
                    {tag.name}
                  </Badge>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => handleEdit(tag)}
                      className="text-muted-foreground hover:text-foreground p-1 rounded"
                    >
                      <Edit2 className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => handleDelete(tag.id)}
                      className="text-muted-foreground hover:text-destructive p-1 rounded"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
        ) : (
          <div className="text-muted-foreground text-sm">
            No custom tags yet. Create a tag to organize your accounts (e.g. Competitor, Campaign). Client and platform tags are managed from the sidebar.
          </div>
        )}
      </div>
    </div>
  );
};
