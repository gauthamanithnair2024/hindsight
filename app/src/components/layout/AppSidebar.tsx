"use client";
import React, { useState, useEffect } from 'react';
import hindsightLogo from '@/assets/hindsight-logo.png';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Home,
  User,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  BarChart3,
  TrendingUp,
  Bell,
  HelpCircle,
  CreditCard,
  Shield,
  Globe,
  Users,
  Image,
  Terminal,
  Target,
  Brain,
  Link2,
  Bookmark,
  Braces,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useSelectedClientTag } from '@/contexts/SelectedClientTagContext';
import { useWhitelabel } from '@/hooks/useWhitelabel';
import { useSuperAdmin } from '@/hooks/useSuperAdmin';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface NavigationItem {
  id: string;
  name: string;
  icon: React.ComponentType<{ className?: string }>;
  path: string;
  hidden?: boolean;
  adminOnly?: boolean;
  /** Hide unless a client tag is selected in the sidebar (connected accounts are per-client). */
  requiresClientTag?: boolean;
}

interface NavGroup {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  items: NavigationItem[];
  defaultExpanded?: boolean;
}

const DEFAULT_CLIENT_COLOR = '#8b5cf6';

export function AppSidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { logout, user } = useAuth();
  const { selectedClientTagId, setSelectedClientTagId } = useSelectedClientTag();
  const { features, allowedRoutes } = useWhitelabel();

  const [addClientOpen, setAddClientOpen] = useState(false);
  const [newClientName, setNewClientName] = useState('');
  const [deleteClientTagId, setDeleteClientTagId] = useState<string | null>(null);

  const createClientTagMutation = useMutation({
    mutationFn: async (name: string) => {
      const { data, error } = await supabase
        .from('tags')
        .insert({
          user_id: user!.id,
          name: name.trim(),
          color: DEFAULT_CLIENT_COLOR,
          tag_type: 'client',
        })
        .select('id, name')
        .single();
      if (error) throw error;
      return data as { id: string; name: string };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['tags'] });
      queryClient.invalidateQueries({ queryKey: ['client-tags'] });
      setSelectedClientTagId(data.id);
      setAddClientOpen(false);
      setNewClientName('');
      toast({ title: 'Client added', description: `"${data.name}" is now available in the client list.` });
    },
    onError: (err: any) => {
      toast({ title: 'Failed to add client', description: err.message || 'Please try again.', variant: 'destructive' });
    },
  });

  const deleteClientTagMutation = useMutation({
    mutationFn: async (tagId: string) => {
      const { error } = await supabase.from('tags').delete().eq('id', tagId);
      if (error) throw error;
    },
    onSuccess: (_data, deletedTagId) => {
      queryClient.invalidateQueries({ queryKey: ['tags'] });
      queryClient.invalidateQueries({ queryKey: ['client-tags'] });
      queryClient.invalidateQueries({ queryKey: ['client-filtered-account-ids'] });
      setSelectedClientTagId((id) => (id === deletedTagId ? null : id));
      setDeleteClientTagId(null);
      toast({ title: 'Client removed', description: 'The client tag has been deleted.' });
    },
    onError: (err: any) => {
      toast({ title: 'Failed to delete client', description: err.message || 'Please try again.', variant: 'destructive' });
    },
  });

  const { data: clientTags = [] } = useQuery({
    queryKey: ['client-tags', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from('tags')
        .select('id, name')
        .eq('user_id', user.id)
        .eq('tag_type', 'client')
        .order('name');
      if (error) throw error;
      return (data || []) as { id: string; name: string }[];
    },
    enabled: !!user?.id,
  });
  const [isOpen, setIsOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);

  const { data: isAdmin } = useQuery({
    queryKey: ['admin-check', user?.id],
    queryFn: async () => {
      if (!user?.id) return false;
      const { data } = await supabase.from('profiles').select('is_admin').eq('id', user.id).single();
      return data?.is_admin || false;
    },
    enabled: !!user?.id
  });

  const { data: isSuperAdmin } = useSuperAdmin();

  const filterItem = (item: NavigationItem, skipAllowedRoutesForAdmin = false) => {
    if (item.hidden) return false;
    if (item.requiresClientTag && !selectedClientTagId) return false;
    const allowBySuperAdmin = skipAllowedRoutesForAdmin && isSuperAdmin && item.path.startsWith('/admin');
    if (!allowBySuperAdmin && !allowedRoutes.some(route => route === item.path)) return false;
    if (item.adminOnly && !isAdmin && !isSuperAdmin) return false;
    return true;
  };

  const navGroups: NavGroup[] = [
    {
      id: 'analytics',
      label: 'Analytics',
      icon: BarChart3,
      defaultExpanded: true,
      items: [
        { id: 'dashboard', name: 'Influencer Hub', icon: Home, path: '/dashboard' },
        { id: 'top-posts', name: 'Content Intel', icon: TrendingUp, path: '/top-posts', hidden: features.hideTopPosts },
        { id: 'starred-posts', name: 'Starred posts', icon: Bookmark, path: '/starred-posts' },
        { id: 'compare', name: 'Compare', icon: BarChart3, path: '/compare' },
      ],
    },
    {
      id: 'content',
      label: 'Content',
      icon: Target,
      defaultExpanded: true,
      items: [
        { id: 'ai-brain', name: 'AI Brain', icon: Brain, path: '/ai-brain', adminOnly: true },
        { id: 'campaigns', name: 'Campaigns', icon: Target, path: '/campaigns' },
      ],
    },
    {
      id: 'monitoring',
      label: 'Monitoring',
      icon: Bell,
      defaultExpanded: true,
      items: [
        { id: 'alerts', name: 'Watchlist Alerts', icon: Bell, path: '/alerts' },
        { id: 'support', name: 'Support & Help', icon: HelpCircle, path: '/support2', hidden: features.hideSupport },
      ],
    },
  ];

  const superAdminPaths = ['/admin/whitelabel', '/admin/referral-management', '/admin/banners'];
  const adminGroup: NavGroup = {
    id: 'admin',
    label: 'Admin',
    icon: Shield,
    defaultExpanded: false,
    items: [
      { id: 'admin-panel', name: 'Admin Panel', icon: Shield, path: '/admin', hidden: features.hideAdmin, adminOnly: true },
      { id: 'api-tester', name: 'API Tester', icon: Terminal, path: '/admin/api-tester', adminOnly: true },
      { id: 'whitelabel', name: 'Whitelabel', icon: Globe, path: '/admin/whitelabel', adminOnly: true },
      { id: 'referrals', name: 'Referrals', icon: Users, path: '/admin/referral-management', adminOnly: true },
      { id: 'banners', name: 'Banners', icon: Image, path: '/admin/banners', adminOnly: true },
    ],
  };
  const getAdminItems = () => adminGroup.items.filter(item => !superAdminPaths.includes(item.path) || isSuperAdmin);

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    navGroups.forEach(g => { initial[g.id] = g.defaultExpanded ?? true; });
    initial['admin'] = adminGroup.defaultExpanded ?? false;
    return initial;
  });

  const footerItems: NavigationItem[] = [
    ...(allowedRoutes.includes('/api-docs')
      ? [{ id: 'api-docs', name: 'API reference', icon: Braces, path: '/api-docs' }]
      : []),
    ...(!features.hideProfile && allowedRoutes.includes('/profile')
      ? [{ id: 'profile', name: 'Profile', icon: User, path: '/profile' }]
      : []),
    ...(!features.hideSubscription && allowedRoutes.includes('/subscription')
      ? [{ id: 'subscription', name: 'Subscription', icon: CreditCard, path: '/subscription' }]
      : []),
  ];

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) {
        setIsOpen(true);
      } else {
        setIsOpen(false);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/');
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      setLogoutDialogOpen(false);
    }
  };

  const handleNavigate = (path: string) => {
    navigate(path);
    if (window.innerWidth < 768) setIsOpen(false);
  };

  const renderNavItem = (item: NavigationItem) => {
    const Icon = item.icon;
    const isActive =
      location.pathname === item.path ||
      (item.path !== '/admin' && location.pathname.startsWith(item.path + '/')) ||
      (item.id === 'your-accounts' && location.pathname.startsWith('/connected-account'));

    return (
      <li key={item.id} className="relative group">
        <button
          onClick={() => handleNavigate(item.path)}
          className={`
            w-full flex items-center gap-2.5 px-3 py-2.5 text-left transition-all duration-150 font-medium border-2
            ${isActive
              ? 'bg-foreground text-background border-foreground shadow-none'
              : 'bg-background text-foreground border-transparent hover:border-foreground hover:shadow-brutal-sm'
            }
            ${isCollapsed ? 'justify-center px-2' : ''}
          `}
          title={isCollapsed ? item.name : undefined}
        >
          <span className={`flex-shrink-0 ${isActive ? 'text-background' : 'text-foreground'}`}>
            <Icon className="h-4 w-4" />
          </span>

          {!isCollapsed && (
            <span className="text-sm">{item.name}</span>
          )}

          {isCollapsed && (
            <div className="absolute left-full ml-2 px-2 py-1 bg-foreground text-background text-xs font-medium whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50 border-2 border-foreground">
              {item.name}
            </div>
          )}
        </button>
      </li>
    );
  };

  const renderNavGroup = (group: NavGroup, items: NavigationItem[], skipAllowedRoutesForAdmin = false) => {
    const filteredItems = items.filter(item => filterItem(item, skipAllowedRoutesForAdmin));
    if (filteredItems.length === 0) return null;

    const isExpanded = expandedGroups[group.id] ?? group.defaultExpanded ?? true;
    const toggleExpand = () => setExpandedGroups(prev => ({ ...prev, [group.id]: !isExpanded }));
    const GroupIcon = group.icon;

    if (isCollapsed) {
      return (
        <ul key={group.id} className="space-y-0.5">
          {filteredItems.map(renderNavItem)}
        </ul>
      );
    }

    return (
      <div key={group.id} className="mb-3">
        <button
          onClick={toggleExpand}
          className="w-full flex items-center gap-2 px-3 py-1.5 text-[10px] font-black uppercase tracking-wider bg-[#E7B008] text-black border-2 border-foreground shadow-brutal-sm hover:shadow-brutal-md transition-all"
        >
          <GroupIcon className="h-3.5 w-3.5" />
          <span className="flex-1 text-left">{group.label}</span>
          {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
        {isExpanded && (
          <ul className="space-y-0.5 mt-0.5">
            {filteredItems.map(renderNavItem)}
          </ul>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Mobile hamburger */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed top-3 left-3 z-50 md:hidden p-2 bg-background border-2 border-foreground shadow-brutal-sm"
        aria-label="Toggle sidebar"
      >
        {isOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-foreground/20 z-30 md:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed md:sticky top-0 left-0 h-screen z-40
          bg-background border-r-2 border-foreground
          flex flex-col
          transition-all duration-200 ease-in-out
          ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
          ${isCollapsed ? 'w-[60px]' : 'w-[240px]'}
        `}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-3 h-16">
          {!isCollapsed && (
            <div className="flex items-center gap-1.5 overflow-hidden">
              <img src={hindsightLogo} alt="Hindsight" className="h-6 w-6 rounded-full flex-shrink-0" />
              <span className="text-base font-extrabold text-foreground whitespace-nowrap" style={{ fontFamily: "'DM Sans', sans-serif" }}>hindsight.social</span>
            </div>
          )}
          {isCollapsed && (
            <button
              type="button"
              onClick={() => setIsCollapsed(false)}
              className="flex justify-center w-full"
              aria-label="Expand sidebar"
              title="Expand sidebar"
            >
              <img src={hindsightLogo} alt="Hindsight" className="h-6 w-6 min-w-[24px] rounded-full" />
            </button>
          )}

          {/* Collapse toggle (desktop only) */}
          {!isCollapsed && (
            <button
              onClick={() => setIsCollapsed(true)}
              className="hidden md:flex items-center justify-center p-1 border-2 border-foreground hover:shadow-brutal-sm transition-all flex-shrink-0"
              aria-label="Collapse sidebar"
            >
              <ChevronLeft className="h-3 w-3" />
            </button>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto p-2">
          {!isCollapsed && (
            <div className="mb-4">
              <div className="flex items-center justify-between gap-1 px-3 mb-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Client
                </p>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => setAddClientOpen(true)}
                    className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                    title="Add client"
                    aria-label="Add client"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => selectedClientTagId && setDeleteClientTagId(selectedClientTagId)}
                    disabled={!selectedClientTagId}
                    className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-muted transition-colors disabled:opacity-40 disabled:pointer-events-none"
                    title={selectedClientTagId ? 'Delete selected client' : 'Select a client to delete'}
                    aria-label="Delete client"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <Select
                value={selectedClientTagId ?? "__all__"}
                onValueChange={(v) => setSelectedClientTagId(v === "__all__" ? null : v)}
              >
                <SelectTrigger className="w-full border-2 border-foreground h-9">
                  <SelectValue placeholder="All accounts" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">All accounts</SelectItem>
                  {clientTags.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Dialog open={addClientOpen} onOpenChange={(open) => { setAddClientOpen(open); if (!open) setNewClientName(''); }}>
                <DialogContent className="border-2 border-foreground max-w-sm">
                  <DialogHeader>
                    <DialogTitle>Add new client</DialogTitle>
                    <DialogDescription>Create a client tag to filter accounts by client in the sidebar.</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 pt-2">
                    <div>
                      <Label htmlFor="new-client-name">Client name</Label>
                      <Input
                        id="new-client-name"
                        placeholder="e.g. Acme Corp"
                        value={newClientName}
                        onChange={(e) => setNewClientName(e.target.value)}
                        className="mt-2"
                        autoFocus
                      />
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setAddClientOpen(false)}>Cancel</Button>
                      <Button
                        onClick={() => {
                          if (!newClientName.trim()) return;
                          createClientTagMutation.mutate(newClientName.trim());
                        }}
                        disabled={!newClientName.trim() || createClientTagMutation.isPending}
                      >
                        {createClientTagMutation.isPending ? 'Adding...' : 'Add client'}
                      </Button>
                    </DialogFooter>
                  </div>
                </DialogContent>
              </Dialog>

              <AlertDialog open={!!deleteClientTagId} onOpenChange={(open) => !open && setDeleteClientTagId(null)}>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete client?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This will remove the client tag and unassign it from all accounts. You can add it again from the client dropdown.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      onClick={() => deleteClientTagId && deleteClientTagMutation.mutate(deleteClientTagId)}
                    >
                      {deleteClientTagMutation.isPending ? 'Deleting...' : 'Delete'}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          )}
          {!isCollapsed && (
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground px-3 mb-2 mt-1">
              Navigation
            </p>
          )}
          {navGroups.map(g => renderNavGroup(g, g.items))}
          {isAdmin && renderNavGroup(adminGroup, getAdminItems(), true)}
        </nav>

        {/* Footer */}
        <div className="p-2 border-t-2 border-foreground space-y-0.5">
          {/* Profile / Subscription */}
          <ul className="space-y-0.5">
            {footerItems.map(renderNavItem)}
          </ul>

          {/* User info + Logout */}
          <div className="pt-1">
            {!isCollapsed ? (
              <div className="flex items-center gap-2 px-3 py-2 border-2 border-foreground bg-muted">
                <div className="h-7 w-7 border-2 border-foreground bg-primary flex items-center justify-center text-xs font-bold text-primary-foreground flex-shrink-0">
                  {user?.email?.charAt(0).toUpperCase() || 'U'}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold truncate">{user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User'}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{user?.email}</p>
                </div>
              </div>
            ) : (
              <div className="flex justify-center py-2">
                <div className="h-7 w-7 border-2 border-foreground bg-primary flex items-center justify-center text-xs font-bold text-primary-foreground">
                  {user?.email?.charAt(0).toUpperCase() || 'U'}
                </div>
              </div>
            )}

            <button
              onClick={() => setLogoutDialogOpen(true)}
              className={`
                w-full flex items-center gap-2.5 px-3 py-2.5 text-left transition-all duration-150 font-medium border-2 border-transparent
                text-destructive hover:border-destructive hover:shadow-brutal-sm mt-0.5
                ${isCollapsed ? 'justify-center px-2' : ''}
              `}
              title={isCollapsed ? 'Logout' : undefined}
            >
              <LogOut className="h-4 w-4 flex-shrink-0" />
              {!isCollapsed && <span className="text-sm">Logout</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* Logout Dialog */}
      <Dialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Logout</DialogTitle>
            <DialogDescription>
              Are you sure you want to logout? You'll need to sign in again to access your account.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLogoutDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleLogout}>
              <LogOut className="h-4 w-4 mr-2" />
              Logout
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
