import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import LoadingSpinner from '@/components/ui/loading';
import { MessageSquare, Plus, Edit3, Trash2, AlertTriangle, Info, CheckCircle, XCircle, Calendar as CalendarIcon } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

interface BannerMessage {
  id: string;
  title: string;
  message: string;
  message_type: 'info' | 'warning' | 'error' | 'success';
  target_origin: string | null;
  is_active: boolean;
  created_at: string;
  expires_at: string | null;
}

interface BannerFormData {
  title: string;
  message: string;
  message_type: 'info' | 'warning' | 'error' | 'success';
  target_origin: string;
  expires_at: Date | undefined;
}

const messageTypeIcons = {
  info: Info,
  warning: AlertTriangle,
  error: XCircle,
  success: CheckCircle,
};

const messageTypeColors = {
  info: 'bg-blue-100 text-blue-800 border-blue-200',
  warning: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  error: 'bg-red-100 text-red-800 border-red-200',
  success: 'bg-green-100 text-green-800 border-green-200',
};

export const BannerMessagesManager = () => {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingMessage, setEditingMessage] = useState<BannerMessage | null>(null);
  const [formData, setFormData] = useState<BannerFormData>({
    title: '',
    message: '',
    message_type: 'info',
    target_origin: 'ALL_USERS',
    expires_at: undefined,
  });

  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Get admin's profile to check their origin
  const { data: adminProfile } = useQuery({
    queryKey: ['admin-profile', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data } = await supabase
        .from('profiles')
        .select('origin')
        .eq('id', user.id)
        .single();
      return data;
    },
    enabled: !!user?.id
  });

  // Get available origins for dropdown
  const { data: availableOrigins = [] } = useQuery({
    queryKey: ['available-origins'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('origin')
        .not('origin', 'is', null)
        .neq('origin', '');

      if (error) throw error;

      // Get unique origins
      const uniqueOrigins = [...new Set(data.map(profile => profile.origin).filter(Boolean))];
      return uniqueOrigins as string[];
    }
  });

  // Fetch banner messages
  const { data: bannerMessages = [], isLoading } = useQuery({
    queryKey: ['banner-messages'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('banner_messages')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as BannerMessage[];
    }
  });

  // Create/Update banner message mutation
  const saveBannerMutation = useMutation({
    mutationFn: async (data: BannerFormData & { id?: string }) => {
      const bannerData = {
        title: data.title,
        message: data.message,
        message_type: data.message_type,
        target_origin: data.target_origin === 'ALL_USERS' ? null : data.target_origin || null,
        expires_at: data.expires_at ? data.expires_at.toISOString() : null,
        created_by_admin_id: user?.id,
      };

      if (data.id) {
        // Update existing
        const { error } = await supabase
          .from('banner_messages')
          .update(bannerData)
          .eq('id', data.id);
        if (error) throw error;
      } else {
        // Create new
        const { error } = await supabase
          .from('banner_messages')
          .insert(bannerData);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['banner-messages'] });
      setIsCreateOpen(false);
      setEditingMessage(null);
      resetForm();
      toast({
        title: 'Success',
        description: 'Banner message saved successfully.',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  });

  // Toggle active status mutation
  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const { error } = await supabase
        .from('banner_messages')
        .update({ is_active: isActive })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['banner-messages'] });
      toast({
        title: 'Success',
        description: 'Banner message updated.',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  });

  // Delete banner message mutation
  const deleteBannerMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('banner_messages')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['banner-messages'] });
      toast({
        title: 'Success',
        description: 'Banner message deleted.',
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  });

  const resetForm = () => {
    setFormData({
      title: '',
      message: '',
      message_type: 'info',
      target_origin: 'ALL_USERS',
      expires_at: undefined,
    });
  };

  const handleEdit = (message: BannerMessage) => {
    setEditingMessage(message);
    setFormData({
      title: message.title,
      message: message.message,
      message_type: message.message_type,
      target_origin: message.target_origin || 'ALL_USERS',
      expires_at: message.expires_at ? new Date(message.expires_at) : undefined,
    });
  };

  const handleSave = () => {
    if (!formData.title || !formData.message) {
      toast({
        title: 'Validation Error',
        description: 'Title and message are required.',
        variant: 'destructive',
      });
      return;
    }

    saveBannerMutation.mutate({
      ...formData,
      ...(editingMessage && { id: editingMessage.id }),
    });
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  return (
    <Card className="w-full">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5" />
          Banner Messages
        </CardTitle>
        <Dialog open={isCreateOpen} onOpenChange={(open) => {
          setIsCreateOpen(open);
          if (!open) {
            setEditingMessage(null);
            resetForm();
          }
        }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Create Banner
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                {editingMessage ? 'Edit Banner Message' : 'Create Banner Message'}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="Banner title..."
                />
              </div>

              <div>
                <Label htmlFor="message">Message</Label>
                <Textarea
                  id="message"
                  value={formData.message}
                  onChange={(e) => setFormData(prev => ({ ...prev, message: e.target.value }))}
                  placeholder="Banner message content..."
                  rows={4}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="message_type">Message Type</Label>
                  <Select
                    value={formData.message_type}
                    onValueChange={(value: 'info' | 'warning' | 'error' | 'success') =>
                      setFormData(prev => ({ ...prev, message_type: value }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="info">Info</SelectItem>
                      <SelectItem value="warning">Warning</SelectItem>
                      <SelectItem value="error">Error</SelectItem>
                      <SelectItem value="success">Success</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="target_origin">Target Origin (Optional)</Label>
                  {adminProfile?.origin && (
                    <p className="text-xs text-gray-400 mb-1">
                      Restricted to your origin: {adminProfile.origin}
                    </p>
                  )}
                  {!adminProfile?.origin && (
                    <p className="text-xs text-gray-400 mb-1">
                      Super admin: Can send to all origins
                    </p>
                  )}
                  <Select
                    value={formData.target_origin}
                    onValueChange={(value) =>
                      setFormData(prev => ({ ...prev, target_origin: value }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select target origin or all users" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL_USERS">All Users</SelectItem>
                      {adminProfile?.origin ? (
                        // Whitelabel admin - only their origin
                        <SelectItem value={adminProfile.origin}>{adminProfile.origin}</SelectItem>
                      ) : (
                        // Super admin - all origins
                        availableOrigins.map(origin => (
                          <SelectItem key={origin} value={origin}>{origin}</SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="expires_at">Expiration Date (Optional)</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal",
                        !formData.expires_at && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {formData.expires_at ? format(formData.expires_at, "PPP") : "Pick expiration date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 glass-effect border-white/20 bg-[#0A0A0A]/95" align="start">
                    <Calendar
                      mode="single"
                      selected={formData.expires_at}
                      onSelect={(date) => setFormData(prev => ({ ...prev, expires_at: date }))}
                      disabled={(date) => date < new Date()}
                      initialFocus
                      className={cn("p-3 pointer-events-auto")}
                    />
                    {formData.expires_at && (
                      <div className="p-3 border-t">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setFormData(prev => ({ ...prev, expires_at: undefined }))}
                          className="w-full"
                        >
                          Clear Date
                        </Button>
                      </div>
                    )}
                  </PopoverContent>
                </Popover>
              </div>

              <div className="flex gap-2 justify-end">
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsCreateOpen(false);
                    setEditingMessage(null);
                    resetForm();
                  }}
                >
                  Cancel
                </Button>
                <Button onClick={handleSave} disabled={saveBannerMutation.isPending}>
                  {saveBannerMutation.isPending ? 'Saving...' : 'Save Banner'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </CardHeader>

      <CardContent>
        {isLoading ? (
          <LoadingSpinner variant="inline" size="md" message="Loading banner messages..." />
        ) : bannerMessages.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No banner messages created yet.
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bannerMessages.map((message) => {
                const Icon = messageTypeIcons[message.message_type];
                const isExpired = message.expires_at && new Date(message.expires_at) < new Date();
                
                return (
                  <TableRow key={message.id}>
                    <TableCell className="font-medium">{message.title}</TableCell>
                    <TableCell>
                      <Badge className={messageTypeColors[message.message_type]}>
                        <Icon className="h-3 w-3 mr-1" />
                        {message.message_type}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {message.target_origin || 'All users'}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={message.is_active}
                          onCheckedChange={(checked) =>
                            toggleActiveMutation.mutate({
                              id: message.id,
                              isActive: checked,
                            })
                          }
                        />
                        {isExpired && (
                          <Badge variant="secondary">Expired</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(message.created_at)}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {message.expires_at ? formatDate(message.expires_at) : 'Never'}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleEdit(message)}
                        >
                          <Edit3 className="h-3 w-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => deleteBannerMutation.mutate(message.id)}
                          disabled={deleteBannerMutation.isPending}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
};