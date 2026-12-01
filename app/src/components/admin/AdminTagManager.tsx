import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Trash2, Edit, Plus, Tags } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import LoadingSpinner from '@/components/ui/loading';

interface AdminTag {
  id: string;
  name: string;
  color: string;
  description: string | null;
  created_at: string;
}

interface AdminTagManagerProps {
  onTagChange?: () => void;
}

export const AdminTagManager = ({ onTagChange }: AdminTagManagerProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [editingTag, setEditingTag] = useState<AdminTag | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    color: '#6366f1',
    description: ''
  });

  const queryClient = useQueryClient();

  // Fetch admin tags
  const { data: adminTags, isLoading } = useQuery({
    queryKey: ['admin-tags'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('admin_tags')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as AdminTag[];
    }
  });

  // Create tag mutation
  const createTagMutation = useMutation({
    mutationFn: async (tagData: { name: string; color: string; description: string }) => {
      const { data, error } = await supabase
        .from('admin_tags')
        .insert([{
          ...tagData,
          created_by_admin_id: (await supabase.auth.getUser()).data.user?.id
        }])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast({
        title: 'Tag created',
        description: 'Admin tag has been created successfully.',
      });
      queryClient.invalidateQueries({ queryKey: ['admin-tags'] });
      onTagChange?.();
      resetForm();
    },
    onError: (error: any) => {
      toast({
        title: 'Error creating tag',
        description: error.message,
        variant: 'destructive',
      });
    }
  });

  // Update tag mutation
  const updateTagMutation = useMutation({
    mutationFn: async ({ id, ...tagData }: AdminTag) => {
      const { data, error } = await supabase
        .from('admin_tags')
        .update(tagData)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast({
        title: 'Tag updated',
        description: 'Admin tag has been updated successfully.',
      });
      queryClient.invalidateQueries({ queryKey: ['admin-tags'] });
      onTagChange?.();
      resetForm();
      setEditingTag(null);
    },
    onError: (error: any) => {
      toast({
        title: 'Error updating tag',
        description: error.message,
        variant: 'destructive',
      });
    }
  });

  // Delete tag mutation
  const deleteTagMutation = useMutation({
    mutationFn: async (tagId: string) => {
      const { error } = await supabase
        .from('admin_tags')
        .delete()
        .eq('id', tagId);

      if (error) throw error;
    },
    onSuccess: () => {
      toast({
        title: 'Tag deleted',
        description: 'Admin tag has been deleted successfully.',
      });
      queryClient.invalidateQueries({ queryKey: ['admin-tags'] });
      onTagChange?.();
    },
    onError: (error: any) => {
      toast({
        title: 'Error deleting tag',
        description: error.message,
        variant: 'destructive',
      });
    }
  });

  const resetForm = () => {
    setFormData({ name: '', color: '#6366f1', description: '' });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;

    if (editingTag) {
      updateTagMutation.mutate({ ...editingTag, ...formData });
    } else {
      createTagMutation.mutate(formData);
    }
  };

  const handleEdit = (tag: AdminTag) => {
    setEditingTag(tag);
    setFormData({
      name: tag.name,
      color: tag.color,
      description: tag.description || ''
    });
  };

  const handleDelete = (tagId: string) => {
    if (confirm('Are you sure you want to delete this tag? This will remove it from all assigned clients.')) {
      deleteTagMutation.mutate(tagId);
    }
  };

  const colorOptions = [
    '#6366f1', '#8b5cf6', '#ec4899', '#ef4444', '#f59e0b',
    '#10b981', '#06b6d4', '#3b82f6', '#6366f1', '#8b5cf6'
  ];

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="bg-gray-800 border-gray-600 text-white hover:bg-gray-700">
          <Tags className="h-4 w-4 mr-2" />
          Manage Tags
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-gray-900 border-gray-700">
        <DialogHeader>
          <DialogTitle className="text-white text-xl flex items-center gap-2">
            <Tags className="h-5 w-5" />
            Admin Tag Manager
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Create/Edit Form */}
          <Card className="glass-card border-white/10">
            <CardHeader>
              <CardTitle className="text-white text-lg">
                {editingTag ? 'Edit Tag' : 'Create New Tag'}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-white">Tag Name</Label>
                  <Input
                    value={formData.name}
                    onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="Enter tag name"
                    className="bg-gray-800 border-gray-600 text-white"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-white">Color</Label>
                  <div className="grid grid-cols-5 gap-2">
                    {colorOptions.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, color }))}
                        className={`w-8 h-8 rounded-full border-2 ${
                          formData.color === color ? 'border-white' : 'border-gray-600'
                        }`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </div>
                  <Input
                    type="color"
                    value={formData.color}
                    onChange={(e) => setFormData(prev => ({ ...prev, color: e.target.value }))}
                    className="w-full h-8 bg-gray-800 border-gray-600"
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-white">Description (Optional)</Label>
                  <Textarea
                    value={formData.description}
                    onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Enter tag description"
                    className="bg-gray-800 border-gray-600 text-white"
                    rows={3}
                  />
                </div>

                <div className="flex gap-2">
                  <Button 
                    type="submit" 
                    disabled={createTagMutation.isPending || updateTagMutation.isPending}
                    className="flex-1"
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    {editingTag ? 'Update Tag' : 'Create Tag'}
                  </Button>
                  {editingTag && (
                    <Button 
                      type="button" 
                      variant="outline"
                      onClick={() => {
                        setEditingTag(null);
                        resetForm();
                      }}
                      className="bg-gray-800 border-gray-600 text-white hover:bg-gray-700"
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Tags List */}
          <Card className="glass-card border-white/10">
            <CardHeader>
              <CardTitle className="text-white text-lg">Existing Tags</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <LoadingSpinner variant="compact" size="sm" message="Loading tags..." />
              ) : adminTags && adminTags.length > 0 ? (
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {adminTags.map((tag) => (
                    <div key={tag.id} className="bg-white/5 rounded-lg p-3 border border-white/10">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Badge 
                            className="text-white border-white/20"
                            style={{ backgroundColor: tag.color }}
                          >
                            {tag.name}
                          </Badge>
                        </div>
                        <div className="flex gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleEdit(tag)}
                            className="text-white/60 hover:text-white hover:bg-white/10 h-8 w-8 p-0"
                          >
                            <Edit className="h-3 w-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDelete(tag.id)}
                            className="text-red-400 hover:text-red-300 hover:bg-red-500/10 h-8 w-8 p-0"
                            disabled={deleteTagMutation.isPending}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                      {tag.description && (
                        <p className="text-white/60 text-sm">{tag.description}</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <Tags className="h-12 w-12 text-white/20 mx-auto mb-3" />
                  <p className="text-white/60">No admin tags created yet.</p>
                  <p className="text-white/40 text-sm">Create your first tag to start organizing clients.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </DialogContent>
    </Dialog>
  );
};