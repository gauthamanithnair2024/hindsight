import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useClientFilteredAccountIds } from '@/hooks/useClientFilteredAccountIds';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { useState } from 'react';
import { Plus } from 'lucide-react';

interface AddAccountToCampaignModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  campaignId: string;
  existingAccountIds: string[];
}

export const AddAccountToCampaignModal = ({
  open,
  onOpenChange,
  campaignId,
  existingAccountIds,
}: AddAccountToCampaignModalProps) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { filteredAccountIds: clientFilteredAccountIds } = useClientFilteredAccountIds();
  const [adding, setAdding] = useState<string | null>(null);

  const { data: accountsRaw } = useQuery({
    queryKey: ['user-social-accounts', user?.id, clientFilteredAccountIds],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('social_accounts')
        .select('id, username, platform, platform_user_id')
        .eq('client_id', user!.id)
        .eq('status', 'active')
        .order('username');
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id && open,
  });

  const accounts = clientFilteredAccountIds === null
    ? accountsRaw ?? []
    : (accountsRaw ?? []).filter((a) => clientFilteredAccountIds?.includes(a.id));
  const availableAccounts = accounts.filter((a) => !existingAccountIds.includes(a.id));

  const handleAdd = async (accountId: string) => {
    setAdding(accountId);
    try {
      const { error } = await supabase.from('campaign_accounts').insert({
        campaign_id: campaignId,
        account_id: accountId,
      });
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ['campaign-accounts', campaignId] });
      toast.success('Account added to campaign');
    } catch (err: any) {
      toast.error(err.message || 'Failed to add account');
    } finally {
      setAdding(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-2 border-foreground shadow-brutal">
        <DialogHeader>
          <DialogTitle>Add Account to Campaign</DialogTitle>
        </DialogHeader>

        <div className="space-y-2 max-h-[400px] overflow-y-auto">
          {availableAccounts.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">
              {accounts.length === 0
                ? 'No accounts found. Add accounts from the dashboard first.'
                : 'All your accounts are already in this campaign.'}
            </p>
          ) : (
            availableAccounts.map((account) => (
              <div
                key={account.id}
                className="flex items-center justify-between p-3 border-2 border-foreground hover:bg-muted transition-colors"
              >
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm">@{account.username}</span>
                  <Badge variant="outline" className="text-[10px]">{account.platform}</Badge>
                </div>
                <Button
                  size="sm"
                  onClick={() => handleAdd(account.id)}
                  disabled={adding === account.id}
                >
                  <Plus className="h-3 w-3 mr-1" />
                  {adding === account.id ? 'Adding...' : 'Add'}
                </Button>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
