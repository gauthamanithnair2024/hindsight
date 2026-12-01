import { useState, useMemo, useEffect, Fragment } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWhitelabel } from '@/hooks/useWhitelabel';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import AddUserModal from '@/components/admin/AddUserModal';
import { AdminTagManager } from '@/components/admin/AdminTagManager';
import { ClientTagAssigner } from '@/components/admin/ClientTagAssigner';
import { BulkImportModal } from '@/components/admin/BulkImportModal';
import { PostTrackingModal } from '@/components/admin/PostTrackingModal';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Users, Activity, Crown, UserCheck, Eye, MoreVertical, TrendingUp, TrendingDown, MessageCircle, Instagram, Youtube, Hash, Plus, UserPlus, Settings, Trash2, Save, Tag, Filter, Search, Edit3, Key, UserX, ExternalLink, AlertTriangle, FileText, MessageSquare, Globe, RefreshCw } from 'lucide-react';
import { useSuperAdmin } from '@/hooks/useSuperAdmin';
import { formatNumber } from '@/utils/accountUtils';
import { toast } from '@/hooks/use-toast';
import { PageHeader } from '@/components/layout/PageHeader';
import { SidebarInset, SidebarTrigger } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { AdminPageLoading } from '@/components/ui/loading';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious, PaginationEllipsis } from '@/components/ui/pagination';
interface AdminTag {
  id: string;
  name: string;
  color: string;
}
interface ClientData {
  id: string;
  email: string;
  full_name: string;
  created_at: string;
  subscription_status: string;
  subscription_end_date: string | null;
  total_accounts: number;
  total_followers: number;
  total_posts: number;
  total_views: number;
  total_comments: number;
  total_likes: number;
  instagram_accounts: number;
  youtube_accounts: number;
  avg_engagement_rate: number;
  last_active: string | null;
  assignedTags?: AdminTag[];
  origin?: string | null;
  banned_accounts: number;
}
interface ClientDetailData {
  user: ClientData;
  accounts: any[];
  recentActivity: any[];
}
interface ClientCardProps {
  client: ClientData;
}
const ClientCard = ({
  client
}: ClientCardProps) => {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [statsModalOpen, setStatsModalOpen] = useState(false);
  const [editEmailOpen, setEditEmailOpen] = useState(false);
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false);
  const [postTrackingOpen, setPostTrackingOpen] = useState(false);
  const [newEmail, setNewEmail] = useState(client.email);
  const [subscriptionData, setSubscriptionData] = useState({
    status: client.subscription_status,
    endDate: client.subscription_end_date ? new Date(client.subscription_end_date).toISOString().split('T')[0] : '',
    maxAccounts: client.total_accounts
  });
  const [newAccountData, setNewAccountData] = useState({
    username: '',
    platform: 'instagram'
  });
  const [retryingAccountId, setRetryingAccountId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const {
    data: clientDetails,
    isLoading: detailsLoading
  } = useQuery({
    queryKey: ['client-details', client.id],
    queryFn: async () => {
      // Get detailed account information for this client
      const {
        data: accounts
      } = await supabase.from('social_accounts').select(`
          id,
          username,
          platform,
          status,
          created_at,
          platform_user_id
        `).eq('client_id', client.id);

      // For Instagram accounts, get banned status
      let accountsWithBannedStatus = accounts || [];
      if (accounts && accounts.length > 0) {
        accountsWithBannedStatus = await Promise.all(accounts.map(async account => {
          if (account.platform === 'instagram') {
            const {
              data: instagramData
            } = await supabase.from('instagram_account_data').select('BANNED').eq('platform_user_id', account.platform_user_id).order('created_at', {
              ascending: false
            }).limit(1).maybeSingle();
            return {
              ...account,
              isBanned: (instagramData as any)?.BANNED || false
            };
          }
          return account;
        }));
      }

      // Get recent activity from account history
      const {
        data: recentActivity
      } = await supabase.from('account_history').select('*').eq('user_id', client.id).order('created_at', {
        ascending: false
      }).limit(10);
      return {
        user: client,
        accounts: accountsWithBannedStatus,
        recentActivity: recentActivity || []
      } as ClientDetailData;
    },
    enabled: detailsOpen
  });

  // Fetch detailed stats for modal
  const {
    data: detailedStats,
    isLoading: statsLoading
  } = useQuery({
    queryKey: ['client-detailed-stats', client.id],
    queryFn: async () => {
      // Get social accounts for this client
      const {
        data: accounts
      } = await supabase.from('social_accounts').select('platform_user_id, platform, username').eq('client_id', client.id).eq('status', 'active');
      if (!accounts || accounts.length === 0) {
        return {
          accounts: [],
          totalStats: {
            followers: 0,
            views: 0,
            posts: 0,
            likes: 0,
            comments: 0
          }
        };
      }

      // Separate Instagram and YouTube accounts
      const instagramAccounts = accounts.filter(acc => acc.platform === 'instagram');
      const youtubeAccounts = accounts.filter(acc => acc.platform === 'youtube');
      let accountsWithStats = [];
      let totalStats = {
        followers: 0,
        views: 0,
        posts: 0,
        likes: 0,
        comments: 0
      };

      // Get Instagram data
      if (instagramAccounts.length > 0) {
        const instagramData = await Promise.all(instagramAccounts.map(async account => {
          const {
            data
          } = await supabase.from('instagram_account_data').select('*').eq('platform_user_id', account.platform_user_id).order('created_at', {
            ascending: false
          }).limit(1).maybeSingle();
          const stats = {
            followers: data?.followers_count || 0,
            views: data?.total_views || 0,
            posts: data?.posts_count || 0,
            likes: data?.total_likes || 0,
            comments: data?.total_comments || 0,
            engagementRate: data?.engagement_rate || 0,
            banned: (data as any)?.BANNED || false
          };
          totalStats.followers += stats.followers;
          totalStats.views += stats.views;
          totalStats.posts += stats.posts;
          totalStats.likes += stats.likes;
          totalStats.comments += stats.comments;
          return {
            ...account,
            stats,
            detailedData: data,
            isBanned: (data as any)?.BANNED || false
          };
        }));
        accountsWithStats.push(...instagramData);
      }

      // Get YouTube data
      if (youtubeAccounts.length > 0) {
        const youtubeData = await Promise.all(youtubeAccounts.map(async account => {
          const {
            data
          } = await supabase.from('youtube_account_data').select('*').eq('platform_user_id', account.platform_user_id).order('created_at', {
            ascending: false
          }).limit(1).maybeSingle();
          const stats = {
            followers: data?.subscriber_count || 0,
            views: data?.total_views || 0,
            posts: data?.total_posts || 0,
            likes: data?.total_likes || 0,
            comments: data?.total_comments || 0,
            engagementRate: data?.engagement_rate || 0
          };
          totalStats.followers += stats.followers;
          totalStats.views += stats.views;
          totalStats.posts += stats.posts;
          totalStats.likes += stats.likes;
          totalStats.comments += stats.comments;
          return {
            ...account,
            stats,
            detailedData: data
          };
        }));
        accountsWithStats.push(...youtubeData);
      }
      return {
        accounts: accountsWithStats,
        totalStats
      };
    },
    enabled: statsModalOpen
  });

  // Mutation for retrying account analysis
  const retryAccountMutation = useMutation({
    mutationFn: async ({ accountId, username, platform }: { accountId: string; username: string; platform: string }) => {
      setRetryingAccountId(accountId);
      
      const functionName = platform === 'instagram' ? 'analyze-instagram-account' : 
                          platform === 'youtube' ? 'analyze-youtube-account' : 
                          'analyze-tiktok-account';
      
      const { error } = await supabase.functions.invoke(functionName, {
        body: { username }
      });
      
      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      setRetryingAccountId(null);
      toast({
        title: 'Analysis Queued',
        description: `Processing @${variables.username}...`
      });
      queryClient.invalidateQueries({ queryKey: ['client-details'] });
    },
    onError: (error: any, variables) => {
      setRetryingAccountId(null);
      toast({
        title: 'Retry Failed',
        description: `Could not process @${variables.username}. Try again later.`,
        variant: 'destructive'
      });
    }
  });

  // Mutation for updating subscription
  const updateSubscriptionMutation = useMutation({
    mutationFn: async (updateData: {
      status: string;
      endDate: string;
      maxAccounts: number;
    }) => {
      const endDateTimestamp = updateData.endDate ? new Date(updateData.endDate).toISOString() : null;

      // Update user_subscriptions table
      const {
        error: subError
      } = await supabase.from('user_subscriptions').upsert({
        user_id: client.id,
        status: updateData.status,
        subscription_start: new Date().toISOString(),
        subscription_end: endDateTimestamp,
        accounts_count: updateData.maxAccounts,
        updated_at: new Date().toISOString()
      });
      if (subError) throw subError;

      // Update profiles table  
      const {
        error: profileError
      } = await supabase.from('profiles').update({
        subscription_status: updateData.status,
        subscription_end_date: endDateTimestamp,
        max_accounts: updateData.maxAccounts
      }).eq('id', client.id);
      if (profileError) throw profileError;
    },
    onSuccess: () => {
      toast({
        title: 'Subscription updated',
        description: 'User subscription has been successfully updated.'
      });
      queryClient.invalidateQueries({
        queryKey: ['admin-clients']
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error updating subscription',
        description: error.message,
        variant: 'destructive'
      });
    }
  });

  // Mutation for adding account
  const addAccountMutation = useMutation({
    mutationFn: async (accountData: {
      username: string;
      platform: string;
    }) => {
      const {
        data: newAccount,
        error
      } = await supabase.from('social_accounts').insert({
        client_id: client.id,
        client_email: client.email,
        username: accountData.username,
        platform: accountData.platform,
        status: 'active'
      }).select().single();
      if (error) throw error;

      // Call appropriate edge function to start processing
      const functionName = accountData.platform === 'instagram' ? 'analyze-instagram-account' : 'analyze-youtube-account';
      const {
        error: functionError
      } = await supabase.functions.invoke(functionName, {
        body: {
          accountId: newAccount.id,
          username: accountData.username,
          clientId: client.id
        }
      });
      if (functionError) {
        console.error(`Error calling ${functionName}:`, functionError);
        // Don't throw here as the account was created successfully
      }
    },
    onSuccess: () => {
      toast({
        title: 'Account added',
        description: 'Social account has been successfully added.'
      });
      setNewAccountData({
        username: '',
        platform: 'instagram'
      });
      queryClient.invalidateQueries({
        queryKey: ['admin-clients']
      });
      queryClient.invalidateQueries({
        queryKey: ['client-details', client.id]
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error adding account',
        description: error.message,
        variant: 'destructive'
      });
    }
  });

  // Mutation for deleting account
  const deleteAccountMutation = useMutation({
    mutationFn: async (accountId: string) => {
      const {
        error
      } = await supabase.from('social_accounts').delete().eq('id', accountId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast({
        title: 'Account deleted',
        description: 'Social account has been successfully deleted.'
      });
      queryClient.invalidateQueries({
        queryKey: ['admin-clients']
      });
      queryClient.invalidateQueries({
        queryKey: ['client-details', client.id]
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error deleting account',
        description: error.message,
        variant: 'destructive'
      });
    }
  });

  // Mutation for updating client email
  const updateEmailMutation = useMutation({
    mutationFn: async (newEmailAddress: string) => {
      const {
        error
      } = await supabase.from('profiles').update({
        email: newEmailAddress
      }).eq('id', client.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast({
        title: 'Email updated',
        description: 'Client email has been successfully updated.'
      });
      setEditEmailOpen(false);
      queryClient.invalidateQueries({
        queryKey: ['admin-clients']
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error updating email',
        description: error.message,
        variant: 'destructive'
      });
    }
  });

  // Mutation for deleting client
  const deleteClientMutation = useMutation({
    mutationFn: async () => {
      // Delete user through edge function (which handles both auth and profile deletion)
      const {
        data,
        error
      } = await supabase.functions.invoke('admin-delete-user', {
        body: {
          userId: client.id
        }
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
    },
    onSuccess: () => {
      toast({
        title: 'Client deleted',
        description: 'Client and all associated data has been successfully deleted.'
      });
      queryClient.invalidateQueries({
        queryKey: ['admin-clients']
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error deleting client',
        description: error.message,
        variant: 'destructive'
      });
    }
  });

  // Mutation for deleting all banned accounts
  const deleteBannedAccountsMutation = useMutation({
    mutationFn: async () => {
      // First, get all banned social accounts for this client
      const {
        data: bannedAccounts,
        error: fetchError
      } = await supabase.from('social_accounts').select('id, username, platform, platform_user_id').eq('client_id', client.id);
      if (fetchError) throw fetchError;
      if (!bannedAccounts || bannedAccounts.length === 0) {
        throw new Error('No accounts found for this user');
      }

      // Check which accounts are banned by checking instagram_account_data
      const bannedAccountIds: string[] = [];
      for (const account of bannedAccounts) {
        if (account.platform_user_id) {
          const {
            data: accountData
          } = await supabase.from('instagram_account_data').select('BANNED').eq('platform_user_id', account.platform_user_id).order('created_at', {
            ascending: false
          }).limit(1);
          if (accountData && accountData.length > 0 && accountData[0].BANNED === true) {
            bannedAccountIds.push(account.id);
          }
        }
      }
      if (bannedAccountIds.length === 0) {
        throw new Error('No banned accounts found');
      }

      // Delete all banned accounts
      const {
        error: deleteError
      } = await supabase.from('social_accounts').delete().in('id', bannedAccountIds);
      if (deleteError) throw deleteError;
      return {
        deletedCount: bannedAccountIds.length
      };
    },
    onSuccess: data => {
      queryClient.invalidateQueries({
        queryKey: ['client-details', client.id]
      });
      toast({
        title: 'Banned accounts deleted',
        description: `Successfully deleted ${data.deletedCount} banned account(s).`
      });
    },
    onError: (error: any) => {
      toast({
        title: 'Error deleting banned accounts',
        description: error.message,
        variant: 'destructive'
      });
    }
  });

  // Mutation for resetting password
  const resetPasswordMutation = useMutation({
    mutationFn: async () => {
      const {
        data,
        error
      } = await supabase.functions.invoke('admin-reset-password', {
        body: {
          userId: client.id
        }
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
    },
    onSuccess: () => {
      toast({
        title: 'Password reset',
        description: 'Password has been reset to: TempPass123!'
      });
      setResetPasswordOpen(false);
    },
    onError: (error: any) => {
      toast({
        title: 'Error resetting password',
        description: error.message,
        variant: 'destructive'
      });
    }
  });
  const handleProfileClick = (username: string, platform: string) => {
    const url = platform === 'youtube' ? `https://youtube.com/@${username}` : `https://instagram.com/${username}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };
  const handleUpdateSubscription = () => {
    updateSubscriptionMutation.mutate({
      status: subscriptionData.status,
      endDate: subscriptionData.endDate,
      maxAccounts: subscriptionData.maxAccounts
    });
  };
  const handleAddAccount = () => {
    if (!newAccountData.username.trim()) {
      toast({
        title: 'Username required',
        description: 'Please enter a username.',
        variant: 'destructive'
      });
      return;
    }
    addAccountMutation.mutate(newAccountData);
  };
  const handleDeleteAccount = (accountId: string) => {
    if (confirm('Are you sure you want to delete this account?')) {
      deleteAccountMutation.mutate(accountId);
    }
  };
  const handleUpdateEmail = () => {
    if (!newEmail.trim() || !newEmail.includes('@')) {
      toast({
        title: 'Invalid email',
        description: 'Please enter a valid email address.',
        variant: 'destructive'
      });
      return;
    }
    updateEmailMutation.mutate(newEmail);
  };
  const handleDeleteClient = () => {
    if (confirm('Are you sure you want to delete this client? This action cannot be undone and will delete all their social accounts and data.')) {
      deleteClientMutation.mutate();
    }
  };
  const handleImpersonateUser = async (userId: string) => {
    try {
      // Generate impersonation session via edge function
      const {
        data,
        error
      } = await supabase.functions.invoke('admin-impersonate-user', {
        body: {
          userId
        }
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      // Edge function now returns the correct magic link with proper redirect URL
      window.open(data.token, '_blank');
      toast({
        title: 'Impersonation session created',
        description: 'Opening user session in new tab...'
      });
    } catch (error: any) {
      toast({
        title: 'Error creating impersonation session',
        description: error.message,
        variant: 'destructive'
      });
    }
  };
  const handleResetPassword = () => {
    resetPasswordMutation.mutate();
  };
  const handleDeleteAllBannedAccounts = () => {
    if (confirm('⚠️ Are you sure you want to delete ALL banned accounts for this user? This action cannot be undone and will permanently remove all accounts marked as banned.')) {
      deleteBannedAccountsMutation.mutate();
    }
  };
  const getStatusBadge = (status: string, endDate: string | null) => {
    if (status === 'active' && endDate && new Date(endDate) > new Date()) {
      return <Badge variant="secondary" className="bg-secondary text-secondary-foreground">Active</Badge>;
    }
    if (status === 'cancelled') {
      return <Badge variant="outline" className="border-muted text-muted-foreground">Cancelled</Badge>;
    }
    return <Badge variant="destructive" className="border-destructive text-destructive-foreground">Inactive</Badge>;
  };
  return <>
      <Card className="premium-card border-primary/20 hover:border-primary/40 transition-all duration-300 floating-shadow hover-scale group overflow-hidden relative backdrop-blur-xl">
        <CardContent className="p-6">
          {/* Header with user info and status */}
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-gradient-to-br from-primary to-accent rounded-full flex items-center justify-center text-primary-foreground font-semibold text-lg">
                {(client.full_name || client.email).charAt(0).toUpperCase()}
              </div>
              <div>
                <h3 className="text-foreground font-semibold text-lg font-space">
                  {client.full_name || 'Unnamed User'}
                </h3>
                <p className="text-muted-foreground text-sm">{client.email}</p>
              </div>
            </div>
            
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground hover:bg-secondary" onClick={e => e.stopPropagation()}>
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="premium-card border-primary/20">
                <DropdownMenuItem onClick={e => {
                e.stopPropagation();
                setDetailsOpen(true);
              }} className="text-foreground hover:bg-secondary">
                  <Eye className="h-4 w-4 mr-2" />
                  View Details
                </DropdownMenuItem>
                <DropdownMenuItem onClick={e => {
                e.stopPropagation();
                setStatsModalOpen(true);
              }} className="text-foreground hover:bg-secondary">
                  <TrendingUp className="h-4 w-4 mr-2" />
                  Detailed Stats
                </DropdownMenuItem>
                <DropdownMenuItem onClick={e => {
                e.stopPropagation();
                setPostTrackingOpen(true);
              }} className="text-foreground hover:bg-secondary">
                  <FileText className="h-4 w-4 mr-2" />
                  Post Tracking
                </DropdownMenuItem>
                <DropdownMenuItem onClick={e => {
                e.stopPropagation();
                setEditEmailOpen(true);
              }} className="text-foreground hover:bg-secondary">
                  <Edit3 className="h-4 w-4 mr-2" />
                  Edit Email
                </DropdownMenuItem>
                <DropdownMenuItem onClick={e => {
                e.stopPropagation();
                setResetPasswordOpen(true);
              }} className="text-foreground hover:bg-secondary">
                  <Key className="h-4 w-4 mr-2" />
                  Reset Password
                </DropdownMenuItem>
                <DropdownMenuItem onClick={e => {
                e.stopPropagation();
                handleImpersonateUser(client.id);
              }} className="text-foreground hover:bg-secondary">
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Sign in as User
                </DropdownMenuItem>
                <DropdownMenuItem onClick={e => {
                e.stopPropagation();
                handleDeleteClient();
              }} className="text-destructive hover:bg-secondary hover:text-destructive">
                  <UserX className="h-4 w-4 mr-2" />
                  Delete Client
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Status Badge */}
          <div className="mb-4">
            {getStatusBadge(client.subscription_status, client.subscription_end_date)}
          </div>

          {/* Assigned Tags */}
          {client.assignedTags && client.assignedTags.length > 0 && <div className="mb-4">
              <div className="flex flex-wrap gap-1">
                {client.assignedTags.map(tag => <Badge key={tag.id} className="text-xs text-foreground border-primary/20" style={{
              backgroundColor: tag.color
            }}>
                    {tag.name}
                  </Badge>)}
              </div>
            </div>}

          {/* Quick Tag Assignment */}
          <div className="mb-4">
            <ClientTagAssigner clientId={client.id} clientName={client.full_name || client.email} trigger={<Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground hover:bg-secondary h-8 px-2" onClick={e => e.stopPropagation()}>
                  <Tag className="h-3 w-3 mr-1" />
                  Tags
                </Button>} />
          </div>

          {/* Enhanced Stats Grid */}
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="glass-card border-primary/10 p-3">
              <div className="flex items-center gap-2 mb-1">
                <Users className="h-4 w-4 text-primary" />
                <span className="text-xs text-muted-foreground">Followers</span>
              </div>
              <div className="text-lg font-bold text-foreground">{formatNumber(client.total_followers)}</div>
            </div>
            <div className="glass-card border-primary/10 p-3">
              <div className="flex items-center gap-2 mb-1">
                <Hash className="h-4 w-4 text-accent" />
                <span className="text-xs text-muted-foreground">Posts</span>
              </div>
              <div className="text-lg font-bold text-foreground">{formatNumber(client.total_posts)}</div>
            </div>
            <div className="glass-card border-primary/10 p-3">
              <div className="flex items-center gap-2 mb-1">
                <Eye className="h-4 w-4 text-secondary-foreground" />
                <span className="text-xs text-muted-foreground">Views</span>
              </div>
              <div className="text-lg font-bold text-foreground">{formatNumber(client.total_views)}</div>
            </div>
            <div className="glass-card border-primary/10 p-3">
              <div className="flex items-center gap-2 mb-1">
                <MessageCircle className="h-4 w-4 text-muted-foreground" />
                <span className="text-xs text-muted-foreground">Comments</span>
              </div>
              <div className="text-lg font-bold text-foreground">{formatNumber(client.total_comments)}</div>
            </div>
          </div>

          {/* Platform Breakdown */}
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="bg-gradient-to-br from-purple-500/15 to-pink-500/15 rounded-lg p-3 border border-purple-500/30">
              <div className="flex items-center gap-2 mb-1">
                <Instagram className="h-4 w-4 text-purple-400" />
                <span className="text-xs text-muted-foreground">Instagram</span>
              </div>
              <div className="text-lg font-bold text-foreground">{client.instagram_accounts}</div>
              {client.banned_accounts > 0 && <div className="flex items-center gap-1 mt-2 pt-2 border-t border-purple-500/20">
                  <AlertTriangle className="h-3 w-3 text-red-400" />
                  <span className="text-xs text-red-400 font-medium">{client.banned_accounts} Banned</span>
                </div>}
            </div>
            <div className="bg-gradient-to-br from-red-500/15 to-red-600/15 rounded-lg p-3 border border-red-500/30">
              <div className="flex items-center gap-2 mb-1">
                <Youtube className="h-4 w-4 text-red-400" />
                <span className="text-xs text-muted-foreground">YouTube</span>
              </div>
              <div className="text-lg font-bold text-foreground">{client.youtube_accounts}</div>
            </div>
          </div>

          {/* Additional Metrics */}
          <div className="space-y-2 mb-4">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground text-sm">Total Likes:</span>
              <span className="text-foreground font-medium">{formatNumber(client.total_likes)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground text-sm">Avg. Engagement:</span>
              <span className="text-foreground font-medium">{client.avg_engagement_rate.toFixed(2)}%</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground text-sm">Total Accounts:</span>
              <span className="text-foreground font-medium">{client.total_accounts}</span>
            </div>
          </div>

          {/* Account Summary */}
          <div className="flex items-center justify-between">
            <div className="text-muted-foreground text-sm">
              Joined {new Date(client.created_at).toLocaleDateString()}
            </div>
            <div className="text-muted-foreground text-sm">
              {client.subscription_status === 'active' ? 'Premium User' : 'Free User'}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Details Modal */}
      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto bg-gray-900 border-gray-700">
          <DialogHeader>
            <DialogTitle className="text-white text-xl flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Admin Controls: {client.full_name || 'Unnamed User'}
            </DialogTitle>
          </DialogHeader>
          
          {detailsLoading ? <div className="flex items-center justify-center p-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-400"></div>
            </div> : <div className="space-y-6">
              {/* Subscription Management */}
              <Card className="glass-card border-white/10">
                <CardHeader>
                  <CardTitle className="text-white text-lg flex items-center gap-2">
                    <Crown className="h-5 w-5 text-purple-400" />
                    Subscription Management
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label className="text-white">Subscription Status</Label>
                      <Select value={subscriptionData.status} onValueChange={value => setSubscriptionData(prev => ({
                    ...prev,
                    status: value
                  }))}>
                        <SelectTrigger className="bg-gray-800 border-gray-600 text-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-gray-800 border-gray-600">
                          <SelectItem value="active">Active</SelectItem>
                          <SelectItem value="cancelled">Cancelled</SelectItem>
                          <SelectItem value="inactive">Inactive</SelectItem>
                          <SelectItem value="expired">Expired</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div className="space-y-2">
                      <Label className="text-white">Subscription End Date</Label>
                      <Input type="date" value={subscriptionData.endDate} onChange={e => setSubscriptionData(prev => ({
                    ...prev,
                    endDate: e.target.value
                  }))} className="bg-gray-800 border-gray-600 text-white" />
                    </div>
                    
                    <div className="space-y-2">
                      <Label className="text-white">Max Accounts</Label>
                      <Input type="number" min="1" max="100" value={subscriptionData.maxAccounts} onChange={e => setSubscriptionData(prev => ({
                    ...prev,
                    maxAccounts: parseInt(e.target.value) || 1
                  }))} className="bg-gray-800 border-gray-600 text-white" />
                    </div>
                  </div>
                  
                  <Button onClick={handleUpdateSubscription} disabled={updateSubscriptionMutation.isPending} className="bg-purple-600 hover:bg-purple-700 text-white">
                    <Save className="h-4 w-4 mr-2" />
                    {updateSubscriptionMutation.isPending ? 'Saving...' : 'Update Subscription'}
                  </Button>
                </CardContent>
              </Card>

              {/* Account Management */}
              <Card className="premium-card border-primary/20">
                <CardHeader>
                  <CardTitle className="text-foreground text-lg flex items-center gap-2">
                    <Users className="h-5 w-5 text-accent" />
                    Account Management
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Bulk Actions */}
                  <div className="border border-destructive/30 rounded-lg p-4 bg-destructive/10">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-foreground font-medium flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-destructive" />
                        Bulk Account Management
                      </h4>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <Button onClick={handleDeleteAllBannedAccounts} disabled={deleteBannedAccountsMutation.isPending} variant="destructive">
                        <Trash2 className="h-4 w-4 mr-2" />
                        {deleteBannedAccountsMutation.isPending ? 'Deleting...' : 'Delete All Banned Accounts'}
                      </Button>
                      <div className="text-sm text-destructive">
                        ⚠️ This will permanently delete all accounts marked as banned
                      </div>
                    </div>
                  </div>

                  {/* Add New Account */}
                  <div className="border border-border rounded-lg p-4 glass-card">
                    <h4 className="text-foreground font-medium mb-3">Add New Account</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label className="text-foreground">Username</Label>
                        <Input value={newAccountData.username} onChange={e => setNewAccountData(prev => ({
                      ...prev,
                      username: e.target.value
                    }))} placeholder="Enter username" className="bg-background border-border text-foreground" />
                      </div>
                      
                      <div className="space-y-2">
                        <Label className="text-foreground">Platform</Label>
                        <Select value={newAccountData.platform} onValueChange={value => setNewAccountData(prev => ({
                      ...prev,
                      platform: value
                    }))}>
                          <SelectTrigger className="bg-background border-border text-foreground">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="premium-card border-primary/20">
                            <SelectItem value="instagram">Instagram</SelectItem>
                            <SelectItem value="youtube">YouTube</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      
                      <div className="flex items-end">
                        <Button onClick={handleAddAccount} disabled={addAccountMutation.isPending} className="w-full bg-secondary hover:bg-secondary/80 text-secondary-foreground">
                          <Plus className="h-4 w-4 mr-2" />
                          {addAccountMutation.isPending ? 'Adding...' : 'Add Account'}
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Existing Accounts */}
                  <div>
                    <h4 className="text-white font-medium mb-3">
                      Existing Accounts ({clientDetails?.accounts.length || 0})
                      {clientDetails?.accounts.filter((a: any) => !a.platform_user_id).length > 0 && (
                        <Badge variant="outline" className="ml-2 border-yellow-500 text-yellow-400">
                          {clientDetails.accounts.filter((a: any) => !a.platform_user_id).length} Pending
                        </Badge>
                      )}
                    </h4>
                    {clientDetails?.accounts && clientDetails.accounts.length > 0 ? <div className="space-y-2">
                        {clientDetails.accounts.map((account: any) => {
                          const isLimbo = !account.platform_user_id;
                          return (
                            <div 
                              key={account.id} 
                              className={`flex items-center justify-between p-3 rounded-lg border transition-all ${
                                isLimbo 
                                  ? 'bg-yellow-500/5 border-yellow-500/30 hover:border-yellow-500/50' 
                                  : 'bg-white/5 border-white/10'
                              }`}
                            >
                            <div className="flex items-center gap-3">
                              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${account.platform === 'instagram' ? 'bg-gradient-to-br from-purple-500 to-pink-500' : 'bg-red-500'}`}>
                                {account.platform === 'instagram' ? <Instagram className="h-4 w-4 text-white" /> : <Youtube className="h-4 w-4 text-white" />}
                              </div>
                              <div>
                                <button onClick={e => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleProfileClick(account.username, account.platform);
                        }} className="text-white font-medium hover:text-purple-400 transition-colors duration-200 flex items-center gap-1 cursor-pointer bg-transparent border-none p-0" title={`View on ${account.platform === 'youtube' ? 'YouTube' : 'Instagram'}`}>
                                  @{account.username}
                                  <ExternalLink className="w-3 h-3 opacity-60" />
                                </button>
                                <div className="flex items-center gap-2">
                                  <div className="text-white/60 text-sm capitalize">{account.platform}</div>
                                  {account.isBanned && <Badge className="bg-red-500/20 text-red-400 border-red-500/30 text-xs">
                                      <AlertTriangle className="h-3 w-3 mr-1" />
                                      BANNED
                                    </Badge>}
                                  {isLimbo && (
                                    <Badge variant="outline" className="border-yellow-500 text-yellow-400 text-xs">
                                      <AlertTriangle className="h-3 w-3 mr-1" />
                                      Pending Data
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant={account.status === 'active' ? 'default' : 'outline'} className={account.status === 'active' ? 'bg-green-500 text-white' : 'border-red-500 text-red-400'}>
                                {account.status}
                              </Badge>
                              {isLimbo && (
                                <Button 
                                  size="sm" 
                                  variant="outline"
                                  onClick={() => retryAccountMutation.mutate({
                                    accountId: account.id,
                                    username: account.username,
                                    platform: account.platform
                                  })}
                                  disabled={retryingAccountId === account.id}
                                  className="border-yellow-500 text-yellow-400 hover:bg-yellow-500/20"
                                  title="Retry Analysis"
                                >
                                  <RefreshCw className={`h-4 w-4 ${retryingAccountId === account.id ? 'animate-spin' : ''}`} />
                                </Button>
                              )}
                              <Button size="sm" variant="destructive" onClick={() => handleDeleteAccount(account.id)} disabled={deleteAccountMutation.isPending} className="bg-red-600 hover:bg-red-700">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                      </div> : <p className="text-white/60 text-center py-4">No accounts found</p>}
                  </div>
                </CardContent>
              </Card>

              {/* Client Overview */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="glass-card border-white/10">
                  <CardHeader>
                    <CardTitle className="text-white text-lg">Account Overview</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-white/60">Email:</span>
                      <span className="text-white">{client.email}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-white/60">Status:</span>
                      {getStatusBadge(client.subscription_status, client.subscription_end_date)}
                    </div>
                    <div className="flex justify-between">
                      <span className="text-white/60">Joined:</span>
                      <span className="text-white">{new Date(client.created_at).toLocaleDateString()}</span>
                    </div>
                    {client.subscription_end_date && <div className="flex justify-between">
                        <span className="text-white/60">Subscription Ends:</span>
                        <span className="text-white">{new Date(client.subscription_end_date).toLocaleDateString()}</span>
                      </div>}
                  </CardContent>
                </Card>

                <Card className="glass-card border-white/10">
                  <CardHeader>
                    <CardTitle className="text-white text-lg">Performance Summary</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-white/60">Total Accounts:</span>
                      <span className="text-white font-semibold">{client.total_accounts}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-white/60">Total Followers:</span>
                      <span className="text-white font-semibold">{formatNumber(client.total_followers)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-white/60">Total Views:</span>
                      <span className="text-white font-semibold">{formatNumber(client.total_views)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-white/60">Total Comments:</span>
                      <span className="text-white font-semibold">{formatNumber(client.total_comments)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-white/60">Total Likes:</span>
                      <span className="text-white font-semibold">{formatNumber(client.total_likes)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-white/60">Avg. Engagement:</span>
                      <span className="text-white font-semibold">{client.avg_engagement_rate.toFixed(2)}%</span>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Recent Activity */}
              <Card className="glass-card border-white/10">
                <CardHeader>
                  <CardTitle className="text-white text-lg">Recent Activity</CardTitle>
                </CardHeader>
                <CardContent>
                  {clientDetails?.recentActivity && clientDetails.recentActivity.length > 0 ? <div className="space-y-2 max-h-48 overflow-y-auto">
                      {clientDetails.recentActivity.map((activity: any) => <div key={activity.id} className="flex items-center justify-between p-2 bg-white/5 rounded border border-white/10">
                          <div className="flex items-center gap-3">
                            <div className={`w-2 h-2 rounded-full ${activity.action === 'add' ? 'bg-green-400' : 'bg-red-400'}`} />
                            <span className="text-white text-sm">
                              {activity.action === 'add' ? 'Added' : 'Removed'} @{activity.account_username}
                            </span>
                          </div>
                          <span className="text-white/60 text-xs">
                            {new Date(activity.created_at).toLocaleDateString()}
                          </span>
                        </div>)}
                    </div> : <p className="text-white/60 text-center py-4">No recent activity</p>}
                </CardContent>
              </Card>
            </div>}
        </DialogContent>
      </Dialog>

      {/* Detailed Stats Modal */}
      <Dialog open={statsModalOpen} onOpenChange={setStatsModalOpen}>
        <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto bg-gray-900 border-gray-700">
          <DialogHeader>
            <DialogTitle className="text-white text-xl flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Detailed Analytics: {client.full_name || 'Unnamed User'}
            </DialogTitle>
          </DialogHeader>
          
          {statsLoading ? <div className="flex items-center justify-center p-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-400"></div>
            </div> : <div className="space-y-6">
              {/* Overview Stats */}
              <Card className="glass-card border-white/10">
                <CardHeader>
                  <CardTitle className="text-white text-lg">Overall Performance</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                    <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                      <div className="flex items-center gap-2 mb-2">
                        <Users className="h-4 w-4 text-purple-400" />
                        <span className="text-sm text-white/60">Total Followers</span>
                      </div>
                      <div className="text-xl font-bold text-white">{formatNumber(detailedStats?.totalStats.followers || 0)}</div>
                    </div>
                    <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                      <div className="flex items-center gap-2 mb-2">
                        <Eye className="h-4 w-4 text-green-400" />
                        <span className="text-sm text-white/60">Total Views</span>
                      </div>
                      <div className="text-xl font-bold text-white">{formatNumber(detailedStats?.totalStats.views || 0)}</div>
                    </div>
                    <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                      <div className="flex items-center gap-2 mb-2">
                        <Hash className="h-4 w-4 text-blue-400" />
                        <span className="text-sm text-white/60">Total Posts</span>
                      </div>
                      <div className="text-xl font-bold text-white">{formatNumber(detailedStats?.totalStats.posts || 0)}</div>
                    </div>
                    <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                      <div className="flex items-center gap-2 mb-2">
                        <TrendingUp className="h-4 w-4 text-red-400" />
                        <span className="text-sm text-white/60">Total Likes</span>
                      </div>
                      <div className="text-xl font-bold text-white">{formatNumber(detailedStats?.totalStats.likes || 0)}</div>
                    </div>
                    <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                      <div className="flex items-center gap-2 mb-2">
                        <MessageCircle className="h-4 w-4 text-yellow-400" />
                        <span className="text-sm text-white/60">Total Comments</span>
                      </div>
                      <div className="text-xl font-bold text-white">{formatNumber(detailedStats?.totalStats.comments || 0)}</div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Individual Account Stats */}
              <Card className="glass-card border-white/10">
                <CardHeader>
                  <CardTitle className="text-white text-lg">Account Breakdown</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {detailedStats?.accounts.map((account, index) => <div key={index} className="bg-white/5 rounded-lg p-4 border border-white/10">
                        <div className="flex items-center gap-3 mb-3">
                          {account.platform === 'instagram' ? <Instagram className="h-5 w-5 text-purple-400" /> : <Youtube className="h-5 w-5 text-red-400" />}
                           <div className="flex-1">
                             <div className="flex items-center gap-2">
                               <button onClick={e => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleProfileClick(account.username, account.platform);
                        }} className="text-white font-medium hover:text-purple-400 transition-colors duration-200 flex items-center gap-1 cursor-pointer bg-transparent border-none p-0" title={`View on ${account.platform === 'youtube' ? 'YouTube' : 'Instagram'}`}>
                                 @{account.username}
                                 <ExternalLink className="w-3 h-3 opacity-60" />
                               </button>
                               {account.isBanned && <Badge className="bg-red-500/20 text-red-400 border-red-500/30 text-xs">
                                   BANNED
                                 </Badge>}
                             </div>
                             <p className="text-white/60 text-sm capitalize">{account.platform}</p>
                           </div>
                        </div>
                        
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                          <div>
                            <p className="text-white/60 text-xs mb-1">
                              {account.platform === 'youtube' ? 'Subscribers' : 'Followers'}
                            </p>
                            <p className="text-white font-medium">{formatNumber(account.stats.followers)}</p>
                          </div>
                          <div>
                            <p className="text-white/60 text-xs mb-1">Views</p>
                            <p className="text-white font-medium">{formatNumber(account.stats.views)}</p>
                          </div>
                          <div>
                            <p className="text-white/60 text-xs mb-1">
                              {account.platform === 'youtube' ? 'Videos' : 'Posts'}
                            </p>
                            <p className="text-white font-medium">{formatNumber(account.stats.posts)}</p>
                          </div>
                          <div>
                            <p className="text-white/60 text-xs mb-1">Likes</p>
                            <p className="text-white font-medium">{formatNumber(account.stats.likes)}</p>
                          </div>
                          <div>
                            <p className="text-white/60 text-xs mb-1">Comments</p>
                            <p className="text-white font-medium">{formatNumber(account.stats.comments)}</p>
                          </div>
                        </div>
                        
                        {account.stats.engagementRate > 0 && <div className="mt-3 pt-3 border-t border-white/10">
                            <p className="text-white/60 text-xs mb-1">Engagement Rate</p>
                            <p className="text-white font-medium">{account.stats.engagementRate.toFixed(2)}%</p>
                          </div>}
                      </div>)}
                    
                    {(!detailedStats?.accounts || detailedStats.accounts.length === 0) && <div className="text-center py-8">
                        <p className="text-white/60">No active social accounts found for this user.</p>
                      </div>}
                  </div>
                </CardContent>
              </Card>
            </div>}
        </DialogContent>
      </Dialog>

      {/* Edit Email Modal */}
      <Dialog open={editEmailOpen} onOpenChange={setEditEmailOpen}>
        <DialogContent className="bg-gray-900 border-gray-700">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              <Edit3 className="h-5 w-5" />
              Edit Client Email
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-white">Current Email</Label>
              <div className="text-white/60 text-sm">{client.email}</div>
            </div>
            <div className="space-y-2">
              <Label className="text-white">New Email</Label>
              <Input type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)} placeholder="Enter new email address" className="bg-gray-800 border-gray-600 text-white" />
            </div>
            <div className="flex gap-2">
              <Button onClick={handleUpdateEmail} disabled={updateEmailMutation.isPending} className="bg-purple-600 hover:bg-purple-700 text-white">
                <Save className="h-4 w-4 mr-2" />
                {updateEmailMutation.isPending ? 'Updating...' : 'Update Email'}
              </Button>
              <Button variant="outline" onClick={() => {
              setEditEmailOpen(false);
              setNewEmail(client.email);
            }} className="border-gray-600 text-white hover:bg-gray-800">
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reset Password Modal */}
      <Dialog open={resetPasswordOpen} onOpenChange={setResetPasswordOpen}>
        <DialogContent className="bg-gray-900 border-gray-700">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              <Key className="h-5 w-5" />
              Reset Client Password
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="text-white/80">
              <p>This will reset the password for <strong>{client.full_name || client.email}</strong> to:</p>
              <div className="bg-gray-800 p-3 rounded mt-2 font-mono text-green-400">
                TempPass123!
              </div>
              <p className="text-sm text-white/60 mt-2">
                The client will need to change this password after logging in.
              </p>
            </div>
            <div className="flex gap-2">
              <Button onClick={handleResetPassword} disabled={resetPasswordMutation.isPending} className="bg-red-600 hover:bg-red-700 text-white">
                <Key className="h-4 w-4 mr-2" />
                {resetPasswordMutation.isPending ? 'Resetting...' : 'Reset Password'}
              </Button>
              <Button variant="outline" onClick={() => setResetPasswordOpen(false)} className="border-gray-600 text-white hover:bg-gray-800">
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Post Tracking Modal */}
      <PostTrackingModal isOpen={postTrackingOpen} onClose={() => setPostTrackingOpen(false)} clientId={client.id} />
    </>;
};
const AdminDashboard = () => {
  const navigate = useNavigate();
  const {
    data: isSuperAdmin
  } = useSuperAdmin();
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showBannedAccountsModal, setShowBannedAccountsModal] = useState(false);
  const [selectedOriginFilter, setSelectedOriginFilter] = useState<string>('all');
  const {
    appName,
    logoUrl
  } = useWhitelabel();
  const [sortOption, setSortOption] = useState<'name' | 'accounts' | 'origin-asc' | 'origin-desc'>('name');
  const queryClient = useQueryClient();
  const [currentPage, setCurrentPage] = useState(1);
  const PAGE_SIZE = 50;

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedOriginFilter, selectedTags, searchQuery]);

  // Fetch admin tags for filtering
  const {
    data: adminTags
  } = useQuery({
    queryKey: ['admin-tags'],
    queryFn: async () => {
      const {
        data,
        error
      } = await supabase.from('admin_tags').select('*').order('name');
      if (error) throw error;
      return data;
    }
  });

  // Get current admin's profile to check origin
  const {
    data: adminProfile
  } = useQuery({
    queryKey: ['admin-profile'],
    queryFn: async () => {
      const {
        data: {
          user
        }
      } = await supabase.auth.getUser();
      if (!user) return null;
      const {
        data
      } = await supabase.from('profiles').select('origin').eq('id', user.id).single();
      return data;
    }
  });

  // Fetch available origins for super admin filter
  const {
    data: availableOrigins
  } = useQuery({
    queryKey: ['available-origins'],
    queryFn: async () => {
      const { data } = await supabase
        .from('profiles')
        .select('origin')
        .not('origin', 'is', null)
        .order('origin');
      
      if (!data) return [];
      
      // Get unique origins
      const uniqueOrigins = Array.from(new Set(data.map(p => p.origin).filter(Boolean)));
      return uniqueOrigins as string[];
    },
    enabled: isSuperAdmin && !adminProfile?.origin
  });

  // Compute effective filter origin
  // If admin has origin, use it (takes precedence)
  // If super admin and selectedOriginFilter is not 'all', use selectedOriginFilter
  // Otherwise, no filter (null)
  const effectiveFilterOrigin = adminProfile?.origin 
    ? adminProfile.origin 
    : (isSuperAdmin && selectedOriginFilter !== 'all' ? selectedOriginFilter : null);
  
  // Get total count of clients
  const {
    data: totalClientsCount
  } = useQuery({
    queryKey: ['admin-clients-count', effectiveFilterOrigin],
    queryFn: async () => {
      let countQuery = supabase.from('profiles').select('*', {
        count: 'exact',
        head: true
      });
      if (effectiveFilterOrigin) {
        countQuery = countQuery.eq('origin', effectiveFilterOrigin);
      }
      const { count } = await countQuery;
      return count || 0;
    },
    enabled: !!adminProfile
  });

  const {
    data: clientsData,
    isLoading
  } = useQuery({
    queryKey: ['admin-clients', effectiveFilterOrigin, currentPage],
    queryFn: async () => {
      // Calculate offset for pagination
      const offset = (currentPage - 1) * PAGE_SIZE;
      
      // Build query based on effective filter origin with pagination
      let profileQuery = supabase.from('profiles').select(`
          id,
          email,
          full_name,
          created_at,
          subscription_status,
          origin
        `)
        .order('created_at', { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);

      // If there's an effective filter origin, only show users with that origin
      if (effectiveFilterOrigin) {
        profileQuery = profileQuery.eq('origin', effectiveFilterOrigin);
      }
      const {
        data: profiles
      } = await profileQuery;
      if (!profiles) return [];

      // Get subscription data for each user
      const clientsWithData = await Promise.all(profiles.map(async profile => {
        // Get latest subscription
        const {
          data: subscription
        } = await supabase.from('user_subscriptions').select('subscription_end, status').eq('user_id', profile.id).order('created_at', {
          ascending: false
        }).limit(1).maybeSingle();

        // Get account count
        const {
          count: accountCount
        } = await supabase.from('social_accounts').select('*', {
          count: 'exact',
          head: true
        }).eq('client_id', profile.id);

        // Get platform-specific account counts
        const {
          count: instagramCount
        } = await supabase.from('social_accounts').select('*', {
          count: 'exact',
          head: true
        }).eq('client_id', profile.id).eq('platform', 'instagram');
        const {
          count: youtubeCount
        } = await supabase.from('social_accounts').select('*', {
          count: 'exact',
          head: true
        }).eq('client_id', profile.id).eq('platform', 'youtube');

        // Get comprehensive stats from Instagram data
        const {
          data: instagramAccounts
        } = await supabase.from('social_accounts').select('platform_user_id').eq('client_id', profile.id).eq('platform', 'instagram');
        let totalFollowers = 0;
        let totalPosts = 0;
        let totalViews = 0;
        let totalLikes = 0;
        let totalComments = 0;
        let engagementRates: number[] = [];
        let bannedAccountsCount = 0;
        if (instagramAccounts && instagramAccounts.length > 0) {
          // Get latest Instagram data for each account
          const latestInstagramData = await Promise.all(instagramAccounts.map(async account => {
            const {
              data
            } = await supabase.from('instagram_account_data').select('followers_count, posts_count, total_views, total_likes, total_comments, engagement_rate').eq('platform_user_id', account.platform_user_id).order('created_at', {
              ascending: false
            }).limit(1).maybeSingle();
            return data;
          }));

          // Get banned status separately for each account
          const bannedStatuses = await Promise.all(instagramAccounts.map(async account => {
            const {
              data
            } = await supabase.from('instagram_account_data').select('*').eq('platform_user_id', account.platform_user_id).order('created_at', {
              ascending: false
            }).limit(1).maybeSingle();
            return (data as any)?.BANNED === true;
          }));
          const validInstagramData = latestInstagramData.filter(Boolean);
          if (validInstagramData.length > 0) {
            totalFollowers += validInstagramData.reduce((sum, data) => sum + (data.followers_count || 0), 0);
            totalPosts += validInstagramData.reduce((sum, data) => sum + (data.posts_count || 0), 0);
            totalViews += validInstagramData.reduce((sum, data) => sum + (data.total_views || 0), 0);
            totalLikes += validInstagramData.reduce((sum, data) => sum + (data.total_likes || 0), 0);
            totalComments += validInstagramData.reduce((sum, data) => sum + (data.total_comments || 0), 0);
            engagementRates.push(...validInstagramData.map(data => data.engagement_rate || 0).filter(rate => rate > 0));
            // Count banned accounts
            bannedAccountsCount = bannedStatuses.filter(Boolean).length;
          }
        }

        // Get YouTube data
        const {
          data: youtubeAccounts
        } = await supabase.from('social_accounts').select('platform_user_id').eq('client_id', profile.id).eq('platform', 'youtube');
        if (youtubeAccounts && youtubeAccounts.length > 0) {
          // Get latest YouTube data for each account
          const latestYoutubeData = await Promise.all(youtubeAccounts.map(async account => {
            const {
              data
            } = await supabase.from('youtube_account_data').select('subscriber_count, total_posts, total_views, total_likes, total_comments, engagement_rate').eq('platform_user_id', account.platform_user_id).order('created_at', {
              ascending: false
            }).limit(1).maybeSingle();
            return data;
          }));
          const validYoutubeData = latestYoutubeData.filter(Boolean);
          if (validYoutubeData.length > 0) {
            totalFollowers += validYoutubeData.reduce((sum, data) => sum + (data.subscriber_count || 0), 0);
            totalPosts += validYoutubeData.reduce((sum, data) => sum + (data.total_posts || 0), 0);
            totalViews += validYoutubeData.reduce((sum, data) => sum + (Number(data.total_views) || 0), 0);
            totalLikes += validYoutubeData.reduce((sum, data) => sum + (Number(data.total_likes) || 0), 0);
            totalComments += validYoutubeData.reduce((sum, data) => sum + (Number(data.total_comments) || 0), 0);
            engagementRates.push(...validYoutubeData.map(data => Number(data.engagement_rate) || 0).filter(rate => rate > 0));
          }
        }

        // Calculate average engagement rate
        const avgEngagementRate = engagementRates.length > 0 ? engagementRates.reduce((sum, rate) => sum + rate, 0) / engagementRates.length : 0;

        // Get assigned admin tags for this client
        const {
          data: clientTags
        } = await supabase.from('admin_client_tags').select(`
              admin_tags (
                id,
                name,
                color
              )
            `).eq('client_id', profile.id);
        const assignedTags = clientTags?.map(item => item.admin_tags).filter(Boolean) || [];
        return {
          id: profile.id,
          email: profile.email,
          full_name: profile.full_name,
          created_at: profile.created_at,
          subscription_status: subscription?.status || 'inactive',
          subscription_end_date: subscription?.subscription_end || null,
          total_accounts: accountCount || 0,
          total_followers: totalFollowers,
          total_posts: totalPosts,
          total_views: totalViews,
          total_comments: totalComments,
          total_likes: totalLikes,
          instagram_accounts: instagramCount || 0,
          youtube_accounts: youtubeCount || 0,
          avg_engagement_rate: avgEngagementRate,
          last_active: null,
          assignedTags: assignedTags,
          banned_accounts: bannedAccountsCount
        } as ClientData;
      }));
      return clientsWithData;
    },
    enabled: !!adminProfile
  });
  const {
    data: overviewStats
  } = useQuery({
    queryKey: ['admin-overview', effectiveFilterOrigin],
    queryFn: async () => {
      // Filter total users by effective filter origin
      let usersQuery = supabase.from('profiles').select('*', {
        count: 'exact',
        head: true
      });
      if (effectiveFilterOrigin) {
        usersQuery = usersQuery.eq('origin', effectiveFilterOrigin);
      }
      const {
        count: totalUsers
      } = await usersQuery;

      // Get user IDs for filtered users to filter subscriptions and accounts
      let profilesQuery = supabase.from('profiles').select('id');
      if (effectiveFilterOrigin) {
        profilesQuery = profilesQuery.eq('origin', effectiveFilterOrigin);
      }
      const {
        data: userProfiles
      } = await profilesQuery;
      const userIds = userProfiles?.map(p => p.id) || [];
      const {
        count: activeSubscriptions
      } = await supabase.from('user_subscriptions').select('*', {
        count: 'exact',
        head: true
      }).eq('status', 'active').gt('subscription_end', new Date().toISOString()).in('user_id', userIds.length > 0 ? userIds : ['']);
      const {
        count: totalAccounts
      } = await supabase.from('social_accounts').select('*', {
        count: 'exact',
        head: true
      }).in('client_id', userIds.length > 0 ? userIds : ['']);
      return {
        totalUsers: totalUsers || 0,
        activeSubscriptions: activeSubscriptions || 0,
        totalAccounts: totalAccounts || 0
      };
    },
    enabled: !!adminProfile
  });

  // Per-origin summary for super-admins (no origin set)  
  const {
    data: originStats
  } = useQuery({
    queryKey: ['admin-origin-stats'],
    queryFn: async () => {
      if (adminProfile?.origin) return [] as {
        origin: string;
        users: number;
        accounts: number;
      }[];
      const {
        data: profiles
      } = await supabase.from('profiles').select('id, origin');
      if (!profiles || profiles.length === 0) return [] as {
        origin: string;
        users: number;
        accounts: number;
      }[];
      const clientIdToOrigin = new Map<string, string>();
      const originUserCounts = new Map<string, number>();
      for (const p of profiles) {
        const origin = (p.origin || 'unknown') as string;
        clientIdToOrigin.set(p.id, origin);
        originUserCounts.set(origin, (originUserCounts.get(origin) || 0) + 1);
      }
      const userIds = profiles.map(p => p.id);
      const {
        data: accounts
      } = await supabase.from('social_accounts').select('client_id').in('client_id', userIds.length > 0 ? userIds : ['']);
      const originAccountCounts = new Map<string, number>();
      if (accounts) {
        for (const acc of accounts) {
          const origin = clientIdToOrigin.get(acc.client_id) || 'unknown';
          originAccountCounts.set(origin, (originAccountCounts.get(origin) || 0) + 1);
        }
      }
      const result = Array.from(originUserCounts.entries()).map(([origin, users]) => ({
        origin,
        users,
        accounts: originAccountCounts.get(origin) || 0
      }));
      result.sort((a, b) => a.origin.localeCompare(b.origin));
      return result;
    },
    enabled: !!adminProfile && !adminProfile?.origin
  });

  // Fetch banned accounts using the consistent view - placed after all other queries
  const {
    data: bannedAccounts
  } = useQuery({
    queryKey: ['banned-accounts-latest', adminProfile?.origin, clientsData?.length],
    queryFn: async () => {
      let query = supabase.from('v_latest_instagram_status').select(`
          username,
          platform_user_id,
          BANNED,
          latest_data_created_at,
          client_id,
          client_email
        `).eq('BANNED', true).order('latest_data_created_at', {
        ascending: false
      });

      // Filter by effective filter origin if applicable
      if (effectiveFilterOrigin && clientsData) {
        const originClientIds = clientsData.map(client => client.id);
        if (originClientIds.length > 0) {
          query = query.in('client_id', originClientIds);
        }
      }
      const {
        data,
        error
      } = await query;
      if (error) throw error;
      return data || [];
    },
    enabled: showBannedAccountsModal && !!adminProfile
  });

  // Filter clients by selected tags and search query
  const filteredClients = clientsData?.filter(client => {
    // Tag filter
    const tagMatch = selectedTags.length === 0 || selectedTags.some(tagId => client.assignedTags?.some(tag => tag.id === tagId));

    // Search filter
    const searchMatch = !searchQuery || client.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) || client.email?.toLowerCase().includes(searchQuery.toLowerCase());
    return tagMatch && searchMatch;
  });

  // Function to generate account audit CSV
  const handleAccountAudit = async () => {
    if (!adminProfile) return;
    try {
      // First get all users filtered by effective filter origin
      let profilesQuery = supabase.from('profiles').select('id, email, origin').eq('is_admin', false);

      // If there's an effective filter origin, only show users with that origin
      if (effectiveFilterOrigin) {
        profilesQuery = profilesQuery.eq('origin', effectiveFilterOrigin);
      }
      const {
        data: profiles
      } = await profilesQuery;
      if (!profiles || profiles.length === 0) {
        toast({
          title: 'No users found',
          description: 'No users to export for this origin.',
          variant: 'destructive'
        });
        return;
      }
      const userIds = profiles.map(p => p.id);

      // Get all social accounts for these users
      const {
        data: accounts
      } = await supabase.from('social_accounts').select(`
          id,
          username,
          platform,
          client_email,
          created_at,
          updated_at,
          platform_user_id,
          client_id
        `).in('client_id', userIds);
      if (!accounts || accounts.length === 0) {
        toast({
          title: 'No accounts found',
          description: 'No accounts to export for this origin.',
          variant: 'destructive'
        });
        return;
      }

      // Get banned status and last updated info for each account
      const auditData = await Promise.all(accounts.map(async account => {
        let isBanned = false;
        let lastAnalyzed = null;
        if (account.platform === 'instagram' && account.platform_user_id) {
          const {
            data: instagramData
          } = await supabase.from('instagram_account_data').select('BANNED, updated_at').eq('platform_user_id', account.platform_user_id).order('created_at', {
            ascending: false
          }).limit(1).maybeSingle();
          if (instagramData) {
            isBanned = (instagramData as any).BANNED === true;
            lastAnalyzed = instagramData.updated_at;
          }
        } else if (account.platform === 'youtube' && account.platform_user_id) {
          const {
            data: youtubeData
          } = await supabase.from('youtube_account_data').select('updated_at').eq('platform_user_id', account.platform_user_id).order('created_at', {
            ascending: false
          }).limit(1).maybeSingle();
          if (youtubeData) {
            lastAnalyzed = youtubeData.updated_at;
          }
        }

        // Find the user profile for this account
        const userProfile = profiles.find(p => p.id === account.client_id);
        return {
          username: account.username,
          platform: account.platform,
          clientEmail: account.client_email,
          accountHealth: isBanned ? 'BANNED' : 'ACTIVE',
          addedDate: new Date(account.created_at).toLocaleDateString(),
          lastUpdated: lastAnalyzed ? new Date(lastAnalyzed).toLocaleDateString() : 'Never',
          origin: userProfile?.origin || 'Unknown',
          accountUrl: account.platform === 'instagram' ? `https://instagram.com/${account.username}` : `https://youtube.com/@${account.username}`
        };
      }));

      // Generate CSV
      const headers = ['Username', 'Platform', 'Client Email', 'Account Health', 'Added Date', 'Last Updated', 'Origin', 'Account URL'];
      const csvContent = [headers.join(','), ...auditData.map(row => [`"${row.username}"`, `"${row.platform}"`, `"${row.clientEmail}"`, `"${row.accountHealth}"`, `"${row.addedDate}"`, `"${row.lastUpdated}"`, `"${row.origin}"`, `"${row.accountUrl}"`].join(','))].join('\n');

      // Download CSV
      const blob = new Blob([csvContent], {
        type: 'text/csv;charset=utf-8;'
      });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `account-audit-${effectiveFilterOrigin || 'all'}-${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast({
        title: 'Audit exported',
        description: `Exported ${auditData.length} accounts to CSV.`
      });
    } catch (error) {
      console.error('Error generating audit:', error);
      toast({
        title: 'Export failed',
        description: 'Failed to generate account audit.',
        variant: 'destructive'
      });
    }
  };
  if (isLoading) {
    return <>
        <AppSidebar />
        <SidebarInset>
          <header className="flex h-16 shrink-0 items-center gap-2 px-4">
            <SidebarTrigger className="-ml-1" />
          </header>
          <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
            <AdminPageLoading message="Loading admin dashboard..." />
          </div>
        </SidebarInset>
      </>;
  }
  return <>
      <AppSidebar />
      <SidebarInset>
        
        <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
        <PageHeader title={`${appName} Admin`} description="Manage all clients and monitor platform usage" icon={Crown} variant="admin" actions={<>
              <Button onClick={() => navigate('/admin/banners')} className="premium-card text-foreground hover:bg-accent/20 hover-scale border-primary/30 flex items-center gap-2">
                <MessageSquare className="h-4 w-4" />
                Banner Messages
              </Button>
              <Button onClick={handleAccountAudit} className="premium-card text-foreground hover:bg-accent/20 hover-scale border-primary/30 flex items-center gap-2" disabled={isLoading}>
                <TrendingDown className="h-4 w-4" />
                Account Audit
              </Button>
              <BulkImportModal />
              <AdminTagManager onTagChange={() => {
            // Refresh clients data when tags change
            queryClient.invalidateQueries({
              queryKey: ['admin-clients']
            });
          }} />
              <AddUserModal />
            </>} />


        {/* Overview Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card className="premium-card border-primary/20 hover-scale">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-foreground">Total Users</CardTitle>
              <Users className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{overviewStats?.totalUsers || 0}</div>
              <p className="text-xs text-muted-foreground">Registered users</p>
            </CardContent>
          </Card>

          <Card className="premium-card border-primary/20 hover-scale">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-foreground">Active Subscriptions</CardTitle>
              <UserCheck className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{overviewStats?.activeSubscriptions || 0}</div>
              <p className="text-xs text-muted-foreground">Paying customers</p>
            </CardContent>
          </Card>

          <Card className="premium-card border-primary/20 hover-scale">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-foreground">Total Accounts</CardTitle>
              <Activity className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-foreground">{overviewStats?.totalAccounts || 0}</div>
              <p className="text-xs text-muted-foreground">Social accounts tracked</p>
              {filteredClients && <button onClick={() => setShowBannedAccountsModal(true)} className="text-xs text-destructive mt-1 flex items-center gap-1 hover:text-destructive/80 transition-colors cursor-pointer">
                  <AlertTriangle className="h-3 w-3" />
                  {clientsData?.reduce((sum, client) => sum + (client.banned_accounts || 0), 0) || 0} banned accounts
                </button>}
            </CardContent>
          </Card>
        </div>

        {/* Search and Filters Section */}
        <div className="mb-6 space-y-4 premium-card border-primary/20 p-4 rounded-lg">
          {/* Search Input */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
            <Input placeholder="Search clients by name or email..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-10 bg-background/50 border-primary/20 text-foreground placeholder:text-muted-foreground focus:border-primary" />
          </div>

          {/* Origin Filter for Super Admins */}
          {isSuperAdmin && !adminProfile?.origin && availableOrigins && availableOrigins.length > 0 && (
            <div>
              <div className="flex items-center gap-3 mb-3">
                <Globe className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground text-sm">Filter by origin:</span>
              </div>
              <Select value={selectedOriginFilter} onValueChange={setSelectedOriginFilter}>
                <SelectTrigger className="w-full bg-background/50 border-primary/20 text-foreground">
                  <SelectValue placeholder="All Origins" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Origins</SelectItem>
                  {availableOrigins.map(origin => (
                    <SelectItem key={origin} value={origin}>
                      {origin}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Tag Filter */}
          {adminTags && adminTags.length > 0 && <div>
              <div className="flex items-center gap-3 mb-3">
                <Filter className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground text-sm">Filter by tags:</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {adminTags.map(tag => <Button key={tag.id} variant={selectedTags.includes(tag.id) ? "default" : "outline"} size="sm" onClick={() => {
                setSelectedTags(prev => prev.includes(tag.id) ? prev.filter(id => id !== tag.id) : [...prev, tag.id]);
              }} className={selectedTags.includes(tag.id) ? "bg-primary text-primary-foreground" : "border-primary/20 text-foreground hover:bg-primary/10"}>
                    <Tag className="h-3 w-3 mr-1" style={{
                  color: tag.color
                }} />
                    {tag.name}
                  </Button>)}
              </div>
            </div>}
        </div>

        {/* Clients Grid - Fixed Size Container */}
        <div className="h-[600px] overflow-y-auto premium-card border-primary/20 rounded-lg p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredClients?.map(client => <ClientCard key={client.id} client={client} />)}
            {filteredClients?.length === 0 && (selectedTags.length > 0 || searchQuery) && <div className="col-span-full text-center py-12">
                <Tag className="h-12 w-12 text-white/20 mx-auto mb-4" />
                <p className="text-white/60">
                  {searchQuery ? 'No clients found matching your search.' : 'No clients found with the selected tags.'}
                </p>
                <div className="flex gap-2 justify-center mt-4">
                  {searchQuery && <Button variant="ghost" onClick={() => setSearchQuery('')} className="text-white/60 hover:text-white hover:bg-white/10">
                      Clear search
                    </Button>}
                  {selectedTags.length > 0 && <Button variant="ghost" onClick={() => setSelectedTags([])} className="text-white/60 hover:text-white hover:bg-white/10">
                      Clear filters
                    </Button>}
                </div>
              </div>}
          </div>
        </div>
        
        {/* Pagination Controls */}
        {totalClientsCount && totalClientsCount > PAGE_SIZE && (
          <div className="flex items-center justify-between mt-6 premium-card border-primary/20 rounded-lg p-4">
            <div className="text-sm text-muted-foreground">
              Showing {((currentPage - 1) * PAGE_SIZE) + 1} - {Math.min(currentPage * PAGE_SIZE, totalClientsCount)} of {totalClientsCount} clients
            </div>
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1}
                    className="border-primary/20 text-foreground hover:bg-primary/10 disabled:opacity-50"
                  >
                    Previous
                  </Button>
                </PaginationItem>
                {Array.from({ length: Math.ceil(totalClientsCount / PAGE_SIZE) }, (_, i) => i + 1)
                  .filter(page => {
                    const totalPages = Math.ceil(totalClientsCount / PAGE_SIZE);
                    // Show first page, last page, current page, and pages around current
                    return page === 1 || 
                           page === totalPages || 
                           Math.abs(page - currentPage) <= 1;
                  })
                  .map((page, idx, arr) => {
                    // Add ellipsis if there's a gap
                    const prevPage = arr[idx - 1];
                    const showEllipsis = prevPage && page - prevPage > 1;
                    
                    return (
                      <Fragment key={page}>
                        {showEllipsis && (
                          <PaginationItem>
                            <PaginationEllipsis />
                          </PaginationItem>
                        )}
                        <PaginationItem>
                          <PaginationLink
                            onClick={() => setCurrentPage(page)}
                            isActive={currentPage === page}
                            className="cursor-pointer"
                          >
                            {page}
                          </PaginationLink>
                        </PaginationItem>
                      </Fragment>
                    );
                  })}
                <PaginationItem>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(prev => Math.min(Math.ceil(totalClientsCount / PAGE_SIZE), prev + 1))}
                    disabled={currentPage >= Math.ceil(totalClientsCount / PAGE_SIZE)}
                    className="border-primary/20 text-foreground hover:bg-primary/10 disabled:opacity-50"
                  >
                    Next
                  </Button>
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        )}
      </div>
        {/* Banned Accounts Modal */}
        <Dialog open={showBannedAccountsModal} onOpenChange={setShowBannedAccountsModal}>
          <DialogContent className="max-w-4xl max-h-[80vh] glass-effect border border-white/10">
            <DialogHeader>
              <DialogTitle className="text-white flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-red-400" />
                Banned Accounts ({bannedAccounts?.length || 0})
              </DialogTitle>
            </DialogHeader>
            <div className="max-h-[60vh] overflow-y-auto">
              {bannedAccounts && bannedAccounts.length > 0 ? <Table>
                  <TableHeader>
                    <TableRow className="border-white/10">
                    <TableHead className="text-white">Username</TableHead>
                    <TableHead className="text-white">Platform ID</TableHead>
                    <TableHead className="text-white">Client Email</TableHead>
                    <TableHead className="text-white">Last Updated</TableHead>
                    <TableHead className="text-white">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bannedAccounts.map((account, index) => <TableRow key={index} className="border-white/10">
                        <TableCell className="text-white font-medium">
                          {account.username || 'N/A'}
                        </TableCell>
                        <TableCell className="text-gray-300">
                          {account.platform_user_id}
                        </TableCell>
                        <TableCell className="text-gray-300">
                          {account.client_email}
                        </TableCell>
                        <TableCell className="text-gray-300">
                          {new Date(account.latest_data_created_at).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          {account.username && <Button variant="ghost" size="sm" className="text-blue-400 hover:text-blue-300 p-0 h-auto" onClick={() => window.open(`https://instagram.com/${account.username}`, '_blank')}>
                              <ExternalLink className="h-4 w-4" />
                            </Button>}
                        </TableCell>
                      </TableRow>)}
                  </TableBody>
                </Table> : <div className="text-center py-8 text-gray-400">
                  No banned accounts found
                </div>}
            </div>
          </DialogContent>
        </Dialog>

      </SidebarInset>
    </>;
};
export { ClientCard };
export default AdminDashboard;