
import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useWhitelabel } from '@/hooks/useWhitelabel';
import { Instagram, MoreHorizontal, Trash2 } from 'lucide-react';
import LoadingSpinner from '@/components/ui/loading';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface SocialAccount {
  id: string;
  username: string;
  platform: string;
  platform_user_id: string | null;
  status: string;
  created_at: string;
}

interface AccountsListProps {
  refreshTrigger: number;
}

const AccountsList = ({ refreshTrigger }: AccountsListProps) => {
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [accountToDelete, setAccountToDelete] = useState<SocialAccount | null>(null);
  const { user } = useAuth();
  const { toast } = useToast();
  const { features } = useWhitelabel();

  const fetchAccounts = async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('social_accounts')
        .select('*')
        .eq('client_id', user.id)
        .eq('platform', 'instagram')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setAccounts(data || []);
    } catch (error) {
      console.error('Error fetching accounts:', error);
      toast({
        title: "Error",
        description: "Failed to load accounts.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const openDeleteDialog = (account: SocialAccount) => {
    setAccountToDelete(account);
    setDeleteDialogOpen(true);
  };

  const handleDeleteAccount = async () => {
    if (!accountToDelete) return;

    try {
      const { error } = await supabase
        .from('social_accounts')
        .delete()
        .eq('id', accountToDelete.id);

      if (error) throw error;

      toast({
        title: "Account Removed",
        description: `@${accountToDelete.username} has been removed from your accounts.`,
      });

      fetchAccounts();
    } catch (error) {
      console.error('Error deleting account:', error);
      toast({
        title: "Error",
        description: "Failed to remove account.",
        variant: "destructive",
      });
    } finally {
      setDeleteDialogOpen(false);
      setAccountToDelete(null);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, [user, refreshTrigger]);

  if (isLoading) {
    return (
      <LoadingSpinner variant="inline" size="sm" message="Loading accounts..." />
    );
  }

  if (accounts.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-400">No Instagram accounts added yet.</p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-4">
        {accounts.map((account) => (
          <Card key={account.id} className="bg-gray-900/50 border-gray-800">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <Instagram className="h-8 w-8 text-pink-500" />
                  <div>
                    <h3 className="text-white font-medium">@{account.username}</h3>
                    <p className="text-gray-400 text-sm">
                      Added {new Date(account.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <span className={`px-2 py-1 rounded-full text-xs ${
                    account.status === 'active' 
                      ? 'bg-green-900 text-green-300' 
                      : 'bg-red-900 text-red-300'
                  }`}>
                    {account.status}
                  </span>
                  {!features.disableAccountDeletion && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="sm" className="text-gray-400 hover:text-white">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent className="bg-gray-800 border-gray-700">
                        <DropdownMenuItem 
                          onClick={() => openDeleteDialog(account)}
                          className="text-red-400 hover:text-red-300 hover:bg-red-900/20"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Remove Account
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="glass-card border-white/10 bg-[#0A0A0A]/95">
          <DialogHeader>
            <DialogTitle className="text-white font-poppins">Remove Account</DialogTitle>
            <DialogDescription className="text-gray-400 font-inter">
              Are you sure you want to remove @{accountToDelete?.username} from your accounts? 
              This action cannot be undone and you'll lose all associated analytics data.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setDeleteDialogOpen(false)}
              className="glass-card border-white/10 text-white font-inter"
            >
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={handleDeleteAccount}
              className="font-inter"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Remove Account
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default AccountsList;
