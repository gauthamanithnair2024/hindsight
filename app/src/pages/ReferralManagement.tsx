import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { SidebarInset, SidebarTrigger } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { AdminPageLoading } from '@/components/ui/loading';
import { PageHeader } from '@/components/layout/PageHeader';
import { Plus, Edit2, Users, TrendingUp, DollarSign } from 'lucide-react';
interface ReferralCode {
  id: string;
  referral_code: string;
  owner_name: string | null;
  owner_email: string | null;
  cost_per_account: number;
  description: string | null;
  is_active: boolean;
  created_at: string;
  total_signups: number;
  total_accounts: number;
  total_revenue: number;
}
interface CreateReferralData {
  referral_code: string;
  owner_name: string;
  owner_email: string;
  cost_per_account: number;
  description?: string;
  is_active: boolean;
}
const ReferralManagement = () => {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<ReferralCode | null>(null);
  const {
    toast
  } = useToast();
  const queryClient = useQueryClient();

  // Fetch referral stats
  const {
    data: referralStats,
    isLoading
  } = useQuery({
    queryKey: ['referral-stats'],
    queryFn: async () => {
      const {
        data,
        error
      } = await supabase.from('referral_stats').select('*').order('created_at', {
        ascending: false
      });
      if (error) throw error;
      return data as ReferralCode[];
    }
  });

  // Create referral code mutation
  const createMutation = useMutation({
    mutationFn: async (data: CreateReferralData) => {
      const {
        error
      } = await supabase.from('referrers').insert({
        referral_code: data.referral_code,
        owner_name: data.owner_name,
        owner_email: data.owner_email,
        cost_per_account: data.cost_per_account,
        description: data.description,
        is_active: data.is_active,
        user_id: (await supabase.auth.getUser()).data.user?.id
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['referral-stats']
      });
      setIsCreateOpen(false);
      toast({
        title: "Referral code created successfully"
      });
    },
    onError: error => {
      toast({
        title: "Error creating referral code",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Update referral code mutation
  const updateMutation = useMutation({
    mutationFn: async (data: Partial<ReferralCode> & {
      id: string;
    }) => {
      const {
        error
      } = await supabase.from('referrers').update({
        owner_name: data.owner_name,
        owner_email: data.owner_email,
        cost_per_account: data.cost_per_account,
        description: data.description,
        is_active: data.is_active
      }).eq('id', data.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['referral-stats']
      });
      setEditingCode(null);
      toast({
        title: "Referral code updated successfully"
      });
    },
    onError: error => {
      toast({
        title: "Error updating referral code",
        description: error.message,
        variant: "destructive"
      });
    }
  });
  const handleCreateSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    createMutation.mutate({
      referral_code: formData.get('referral_code') as string,
      owner_name: formData.get('owner_name') as string,
      owner_email: formData.get('owner_email') as string,
      cost_per_account: parseInt(formData.get('cost_per_account') as string),
      description: formData.get('description') as string || undefined,
      is_active: formData.get('is_active') === 'on'
    });
  };
  const handleUpdateSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingCode) return;
    const formData = new FormData(e.currentTarget);
    updateMutation.mutate({
      id: editingCode.id,
      owner_name: formData.get('owner_name') as string,
      owner_email: formData.get('owner_email') as string,
      cost_per_account: parseInt(formData.get('cost_per_account') as string),
      description: formData.get('description') as string || undefined,
      is_active: formData.get('is_active') === 'on'
    });
  };
  if (isLoading) {
    return <>
        <AppSidebar />
        <SidebarInset>
          <header className="flex h-16 shrink-0 items-center gap-2 px-4">
            <SidebarTrigger className="-ml-1" />
          </header>
          <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
            <AdminPageLoading message="Loading referral management..." />
          </div>
        </SidebarInset>
      </>;
  }
  const totalStats = referralStats?.reduce((acc, stat) => ({
    signups: acc.signups + stat.total_signups,
    accounts: acc.accounts + stat.total_accounts,
    revenue: acc.revenue + stat.total_revenue
  }), {
    signups: 0,
    accounts: 0,
    revenue: 0
  }) || {
    signups: 0,
    accounts: 0,
    revenue: 0
  };
  return <>
      <AppSidebar />
      <SidebarInset>
        
        <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
          <PageHeader title="Referral Management" description="Manage referral codes and track performance" icon={Users} variant="admin" />
          <div className="flex items-center justify-between">
            <div></div>
        
        <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="h-4 w-4" />
              Create Referral Code
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Referral Code</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="referral_code">Referral Code *</Label>
                <Input id="referral_code" name="referral_code" placeholder="e.g., PARTNER2024" required />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="owner_name">Owner Name *</Label>
                <Input id="owner_name" name="owner_name" placeholder="Partner's full name" required />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="owner_email">Owner Email *</Label>
                <Input id="owner_email" name="owner_email" type="email" placeholder="partner@example.com" required />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="cost_per_account">Cost Per Account (cents) *</Label>
                <Input id="cost_per_account" name="cost_per_account" type="number" min="0" placeholder="1700" required />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea id="description" name="description" placeholder="Optional description or notes" />
              </div>
              
              <div className="flex items-center space-x-2">
                <Switch id="is_active" name="is_active" defaultChecked />
                <Label htmlFor="is_active">Active</Label>
              </div>
              
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Creating...' : 'Create Code'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Stats Overview */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Signups</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalStats.signups}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Accounts</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalStats.accounts}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              ${((totalStats.revenue || 0) / 100).toFixed(2)}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Referral Codes List */}
      <div className="space-y-4">
        <h2 className="text-xl font-semibold">Referral Codes</h2>
        
        {!referralStats || referralStats.length === 0 ? <Card>
            <CardContent className="p-6 text-center text-muted-foreground">
              No referral codes found. Create your first one to get started.
            </CardContent>
          </Card> : <div className="grid gap-4">
            {referralStats.map(code => <Card key={code.id}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <CardTitle className="text-lg font-mono">
                          {code.referral_code}
                        </CardTitle>
                        <Badge variant={code.is_active ? "default" : "secondary"}>
                          {code.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Owner: {code.owner_name} ({code.owner_email})
                      </p>
                    </div>
                    
                    <Button variant="outline" size="sm" onClick={() => setEditingCode(code)} className="gap-2">
                      <Edit2 className="h-4 w-4" />
                      Edit
                    </Button>
                  </div>
                </CardHeader>
                
                <CardContent>
                  <div className="grid gap-4 md:grid-cols-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Cost per Account</p>
                      <p className="font-semibold">${(code.cost_per_account / 100).toFixed(2)}</p>
                    </div>
                    
                    <div>
                      <p className="text-sm text-muted-foreground">Total Signups</p>
                      <p className="font-semibold">{code.total_signups}</p>
                    </div>
                    
                    <div>
                      <p className="text-sm text-muted-foreground">Total Accounts</p>
                      <p className="font-semibold">{code.total_accounts}</p>
                    </div>
                    
                    <div>
                      <p className="text-sm text-muted-foreground">Revenue Generated</p>
                      <p className="font-semibold">${((code.total_revenue || 0) / 100).toFixed(2)}</p>
                    </div>
                  </div>
                  
                  {code.description && <div className="mt-4">
                      <p className="text-sm text-muted-foreground">Description</p>
                      <p className="text-sm">{code.description}</p>
                    </div>}
                </CardContent>
              </Card>)}
          </div>}
      </div>

      {/* Edit Dialog */}
      <Dialog open={!!editingCode} onOpenChange={() => setEditingCode(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Referral Code: {editingCode?.referral_code}</DialogTitle>
          </DialogHeader>
          {editingCode && <form onSubmit={handleUpdateSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="edit_owner_name">Owner Name *</Label>
                <Input id="edit_owner_name" name="owner_name" defaultValue={editingCode.owner_name || ''} required />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="edit_owner_email">Owner Email *</Label>
                <Input id="edit_owner_email" name="owner_email" type="email" defaultValue={editingCode.owner_email || ''} required />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="edit_cost_per_account">Cost Per Account (cents) *</Label>
                <Input id="edit_cost_per_account" name="cost_per_account" type="number" min="0" defaultValue={editingCode.cost_per_account} required />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="edit_description">Description</Label>
                <Textarea id="edit_description" name="description" defaultValue={editingCode.description || ''} />
              </div>
              
              <div className="flex items-center space-x-2">
                <Switch id="edit_is_active" name="is_active" defaultChecked={editingCode.is_active} />
                <Label htmlFor="edit_is_active">Active</Label>
              </div>
              
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setEditingCode(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? 'Updating...' : 'Update Code'}
                </Button>
              </div>
            </form>}
        </DialogContent>
      </Dialog>
        </div>
      </SidebarInset>
    </>;
};
export default ReferralManagement;