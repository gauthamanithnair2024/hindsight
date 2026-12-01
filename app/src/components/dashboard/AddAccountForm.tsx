import { useState, useEffect, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useSelectedClientTag } from '@/contexts/SelectedClientTagContext';
import { toast } from '@/hooks/use-toast';
import { Plus, Instagram, Youtube, Clock, Users } from 'lucide-react';
import { TikTokIcon } from '@/components/ui/TikTokIcon';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { logAccountAction, checkForAbuse, flagUserForAbuse } from '@/utils/accountHistoryUtils';
import { cn } from '@/lib/utils';

interface AddAccountFormProps {
  onSuccess: (username: string) => void;
}

export const AddAccountForm = ({
  onSuccess
}: AddAccountFormProps) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { selectedClientTagId: sidebarClientTagId } = useSelectedClientTag();
  const [username, setUsername] = useState('');
  const [platform, setPlatform] = useState<'instagram' | 'youtube' | 'tiktok'>('instagram');
  const [isLoading, setIsLoading] = useState(false);
  const [queueSize, setQueueSize] = useState<number | null>(null);
  const [assignClientOpen, setAssignClientOpen] = useState(false);
  const [pendingAccountId, setPendingAccountId] = useState<string | null>(null);
  const [pendingUsername, setPendingUsername] = useState('');
  const [selectedClientTagId, setSelectedClientTagId] = useState<string>('__none__');
  const [assigningClient, setAssigningClient] = useState(false);
  const assignClosedRef = useRef(false);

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

  const getQueueMessage = (size: number): string => {
    if (size >= 8) return `High demand right now (${size} jobs queued). Processing could take 20-30 minutes. Your account is safe and will be analyzed automatically.`;
    if (size >= 4) return `The analysis queue is busy (${size} jobs ahead). Processing may take 10-15 minutes.`;
    return `There are ${size} accounts being processed. Your account will be analyzed shortly.`;
  };

  const checkQueue = useCallback(async () => {
    try {
      const { data } = await supabase.functions.invoke('check-ingest-queue');
      if (data?.queue_size != null) setQueueSize(data.queue_size);
    } catch (e) {
      console.error('Queue check failed:', e);
    }
  }, []);

  useEffect(() => {
    if (platform !== 'instagram') {
      setQueueSize(null);
      return;
    }
    checkQueue();
    const interval = setInterval(checkQueue, 30000);
    return () => clearInterval(interval);
  }, [platform, checkQueue]);

  const checkExistingAccount = async (username: string, platform: string) => {
    try {
      console.log(`Checking for existing account: ${username} on ${platform}`);
      const { data, error } = await supabase.rpc('check_account_duplicate', {
        check_username: username,
        check_platform: platform
      });
      if (error) {
        console.error('Error checking existing account:', error);
        throw error;
      }
      console.log('Duplicate check result:', data);
      if ((data as any)?.username_exists) {
        return { username, platform, exists: true };
      }
      console.log('No existing account found');
      return null;
    } catch (error) {
      console.error('Error checking existing account:', error);
      return null;
    }
  };

  const checkIfUserAlreadyHasAccount = async (username: string, platform: string) => {
    try {
      const { data, error } = await supabase.rpc('user_has_account', {
        check_username: username,
        check_platform: platform
      });
      if (error) {
        console.error('Error checking user accounts:', error);
        return false;
      }
      return data || false;
    } catch (error) {
      console.error('Error checking user accounts:', error);
      return false;
    }
  };

  const checkAccountLimit = async () => {
    try {
      console.log('Checking account limit for user:', user!.id);
      const [profileResult, accountsResult] = await Promise.all([
        supabase.from('profiles').select('max_accounts').eq('id', user!.id).single(),
        supabase.from('social_accounts').select('id').eq('client_id', user!.id)
      ]);
      if (profileResult.error) {
        console.error('Error fetching profile:', profileResult.error);
        return { canAdd: false, maxAccounts: 1, currentCount: 0 };
      }
      if (accountsResult.error) {
        console.error('Error fetching accounts:', accountsResult.error);
        return { canAdd: false, maxAccounts: profileResult.data.max_accounts || 1, currentCount: 0 };
      }
      const maxAccounts = profileResult.data.max_accounts || 1;
      const currentCount = accountsResult.data.length;
      console.log(`Account limit check - Current: ${currentCount}, Max: ${maxAccounts}`);
      return { canAdd: currentCount < maxAccounts, maxAccounts, currentCount };
    } catch (error) {
      console.error('Error checking account limit:', error);
      return { canAdd: false, maxAccounts: 1, currentCount: 0 };
    }
  };

  const duplicateAccountForUser = async (existingAccount: any, username: string, platform: string) => {
    try {
      console.log('Duplicating account for user:', existingAccount);
      const { data: brokenAccount, error: checkError } = await supabase
        .from('social_accounts')
        .select('id, platform_user_id')
        .eq('client_id', user!.id)
        .eq('username', username)
        .eq('platform', platform)
        .eq('status', 'active')
        .maybeSingle();
      if (checkError && checkError.code !== 'PGRST116') {
        console.error('Error checking for existing broken account:', checkError);
        throw checkError;
      }

      let actualPlatformUserId = null;
      if (platform === 'instagram') {
        const { data: instagramData } = await supabase
          .from('instagram_account_data')
          .select('platform_user_id')
          .or(`username.eq.${username},username.eq.${username.replace(/_/g, '.')},username.ilike.%${username.replace(/_/g, '%')}%`)
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        actualPlatformUserId = instagramData?.platform_user_id;
      } else if (platform === 'youtube') {
        const { data: youtubeData } = await supabase
          .from('youtube_account_data')
          .select('platform_user_id')
          .or(`username.eq.${username},username.ilike.%${username}%`)
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        actualPlatformUserId = youtubeData?.platform_user_id;
      } else if (platform === 'tiktok') {
        const { data: tiktokData } = await supabase
          .from('tiktok_account_data')
          .select('platform_user_id')
          .or(`username.eq.${username},username.ilike.%${username}%`)
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        actualPlatformUserId = tiktokData?.platform_user_id;
      }

      if (brokenAccount) {
        console.log('Updating broken account with platform_user_id:', actualPlatformUserId);
        const { error: updateError } = await supabase
          .from('social_accounts')
          .update({ platform_user_id: actualPlatformUserId })
          .eq('id', brokenAccount.id);
        if (updateError) {
          console.error('Error updating broken account:', updateError);
          throw updateError;
        }
        console.log('Broken account fixed successfully');
        return brokenAccount.id;
      } else {
        const { data: inserted, error } = await supabase.from('social_accounts').insert({
          username: username,
          client_id: user!.id,
          client_email: user!.email,
          platform: platform,
          platform_user_id: actualPlatformUserId || existingAccount.platform_user_id,
          status: 'active'
        }).select('id').single();
        if (error) {
          console.error('Error duplicating account:', error);
          throw error;
        }
        console.log('Account duplicated successfully');
        return inserted?.id ?? null;
      }
    } catch (error) {
      console.error('Error duplicating account:', error);
      return null;
    }
  };

  const addNewAccount = async (username: string, platform: string): Promise<string | null> => {
    try {
      console.log('Adding new account:', username, 'on', platform);
      const { data, error } = await supabase.from('social_accounts').insert({
        username: username,
        client_id: user!.id,
        client_email: user!.email,
        platform: platform,
        status: 'active'
      }).select('id').single();
      if (error) {
        console.error('Error adding new account:', error);
        throw error;
      }
      console.log('New account added successfully');
      return data?.id ?? null;
    } catch (error) {
      console.error('Error adding new account:', error);
      return null;
    }
  };

  const triggerAnalysis = async (username: string, platform: string) => {
    try {
      const functionName = platform === 'instagram' ? 'analyze-instagram-account' : 
                          platform === 'youtube' ? 'analyze-youtube-account' : 
                          'analyze-tiktok-account';
      console.log(`Triggering ${platform} analysis for: ${username}`);
      supabase.functions.invoke(functionName, {
        body: { username }
      }).catch(error => {
        console.error('Background analysis error (non-blocking):', error);
      });
      console.log('Analysis triggered in background');
    } catch (error) {
      console.error('Error triggering background analysis:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !user) return;
    const currentUsername = username.trim();
    setIsLoading(true);
    try {
      const isAbuser = await checkForAbuse();
      if (isAbuser) {
        toast({
          title: "Account Restricted",
          description: "Your account has been flagged for suspicious activity. Please contact support.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      console.log(`=== STARTING ACCOUNT ADDITION FOR: ${currentUsername} ===`);

      const limitCheck = await checkAccountLimit();
      if (!limitCheck.canAdd) {
        console.log('USER HAS REACHED ACCOUNT LIMIT - STOPPING');
        toast({
          title: 'Account limit reached',
          description: `You can track up to ${limitCheck.maxAccounts} account${limitCheck.maxAccounts > 1 ? 's' : ''} with your current plan. Please upgrade to add more accounts.`,
          variant: 'destructive'
        });
        setIsLoading(false);
        return;
      }

      const userAlreadyHasAccount = await checkIfUserAlreadyHasAccount(currentUsername, platform);
      if (userAlreadyHasAccount) {
        console.log('USER ALREADY HAS THIS ACCOUNT - STOPPING');
        toast({
          title: 'Account already exists',
          description: `You already have @${currentUsername} in your ${platform} account list.`,
          variant: 'destructive'
        });
        setIsLoading(false);
        return;
      }

      const existingAccount = await checkExistingAccount(currentUsername, platform);
      console.log('EXISTING ACCOUNT CHECK RESULT:', existingAccount);
      if (existingAccount) {
        console.log('=== FLOW A: ACCOUNT EXISTS - DUPLICATING ===');
        const newAccountId = await duplicateAccountForUser(existingAccount, currentUsername, platform);
        if (newAccountId) {
          await logAccountAction({ username: currentUsername, platform, action: 'add' });
          const isNowAbuser = await checkForAbuse();
          if (isNowAbuser) { await flagUserForAbuse(); }
          console.log('=== DUPLICATION SUCCESSFUL - FLOW ENDS ===');
          toast({
            title: 'Account added successfully!',
            description: queueSize != null && queueSize > 3
              ? `@${currentUsername} has been added. There are ${queueSize} jobs in the queue — your data will appear once processing completes.`
              : `@${currentUsername} has been added to your ${platform} tracking list.`
          });
          setUsername('');
          setIsLoading(false);
          if (clientTags.length > 0 && sidebarClientTagId) {
            try {
              const { error } = await supabase.from('account_tags').insert({
                account_id: newAccountId,
                tag_id: sidebarClientTagId,
              });
              if (error) throw error;
              queryClient.invalidateQueries({ queryKey: ['account-tags'] });
              queryClient.invalidateQueries({ queryKey: ['social-accounts-with-data'] });
              queryClient.invalidateQueries({ queryKey: ['client-tags'] });
              queryClient.invalidateQueries({ queryKey: ['client-filtered-account-ids'] });
              toast({ title: 'Assigned to client', description: `@${currentUsername} is now mapped to the selected client.` });
              onSuccess(currentUsername);
            } catch (_) {
              assignClosedRef.current = false;
              setPendingAccountId(newAccountId);
              setPendingUsername(currentUsername);
              setSelectedClientTagId('__none__');
              setAssignClientOpen(true);
              // onSuccess is not called here; dialog will call it on Skip, Assign, or close
            }
          } else {
            onSuccess(currentUsername);
          }
          return;
        } else {
          throw new Error('Failed to duplicate account');
        }
      }

      console.log('=== FLOW B: ACCOUNT NOT FOUND - ADDING NEW ACCOUNT ===');
      const newAccountId = await addNewAccount(currentUsername, platform);
      if (newAccountId) {
        await logAccountAction({ username: currentUsername, platform, action: 'add' });
        const isNowAbuser = await checkForAbuse();
        if (isNowAbuser) { await flagUserForAbuse(); }
        console.log('=== NEW ACCOUNT ADDED - TRIGGERING ANALYSIS ===');
        toast({
          title: 'Account added successfully!',
          description: queueSize != null && queueSize > 3
            ? `@${currentUsername} has been added. There are ${queueSize} jobs in the queue — your data will appear once processing completes.`
            : `@${currentUsername} has been added to your ${platform} tracking list. Analysis will begin shortly.`
        });
        triggerAnalysis(currentUsername, platform);
        checkQueue();
        setUsername('');
        setIsLoading(false);
        if (clientTags.length > 0 && sidebarClientTagId) {
          try {
            const { error } = await supabase.from('account_tags').insert({
              account_id: newAccountId,
              tag_id: sidebarClientTagId,
            });
            if (error) throw error;
            queryClient.invalidateQueries({ queryKey: ['account-tags'] });
            queryClient.invalidateQueries({ queryKey: ['social-accounts-with-data'] });
            queryClient.invalidateQueries({ queryKey: ['client-tags'] });
            queryClient.invalidateQueries({ queryKey: ['client-filtered-account-ids'] });
            toast({ title: 'Assigned to client', description: `@${currentUsername} is now mapped to the selected client.` });
            onSuccess(currentUsername);
          } catch (_) {
            assignClosedRef.current = false;
            setPendingAccountId(newAccountId);
            setPendingUsername(currentUsername);
            setSelectedClientTagId('__none__');
            setAssignClientOpen(true);
            // onSuccess is not called here; dialog will call it on Skip, Assign, or close
          }
        } else {
          onSuccess(currentUsername);
        }
      } else {
        throw new Error('Failed to add account to database');
      }
    } catch (error) {
      console.error('Error adding account:', error);
      toast({
        title: 'Error adding account',
        description: 'Please try again.',
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {platform === 'instagram' && queueSize != null && queueSize > 0 && (
        <div className={cn(
          "flex items-start gap-2 p-3 rounded-md text-sm border",
          queueSize >= 8 ? "bg-destructive/10 border-destructive/30 text-destructive" :
          queueSize >= 4 ? "bg-yellow-500/10 border-yellow-500/30 text-yellow-700 dark:text-yellow-400" :
          "bg-primary/10 border-primary/30 text-primary"
        )}>
          <Clock className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{getQueueMessage(queueSize)}</span>
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="platform">Platform</Label>
          <Select value={platform} onValueChange={(value: 'instagram' | 'youtube' | 'tiktok') => setPlatform(value)}>
            <SelectTrigger className="mt-2">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="instagram">
                <div className="flex items-center gap-2">
                  <Instagram className="h-4 w-4" />
                  Instagram
                </div>
              </SelectItem>
              <SelectItem value="youtube" disabled className="opacity-40 cursor-not-allowed">
                <div className="flex items-center gap-2">
                  <Youtube className="h-4 w-4" />
                  YouTube
                  <span className="text-xs bg-muted text-muted-foreground px-1 py-0.5 font-medium border border-border">
                    COMING SOON
                  </span>
                </div>
              </SelectItem>
              <SelectItem value="tiktok" disabled className="opacity-40 cursor-not-allowed">
                <div className="flex items-center gap-2">
                  <TikTokIcon className="h-4 w-4" size={16} />
                  TikTok
                  <span className="text-xs bg-muted text-muted-foreground px-1 py-0.5 font-medium border border-border">
                    COMING SOON
                  </span>
                </div>
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label htmlFor="username">
            {platform === 'instagram' ? 'Instagram Username' : platform === 'youtube' ? 'YouTube Handle' : 'TikTok Username'}
          </Label>
          <Input
            id="username"
            type="text"
            placeholder={platform === 'instagram' ? 'Enter username (without @)' : platform === 'youtube' ? 'Enter handle (e.g., @PewDiePie)' : 'Enter username (without @)'}
            value={username}
            onChange={e => setUsername(e.target.value.replace(/[@]/g, ''))}
            disabled={isLoading}
            className="mt-2"
            required
          />
        </div>
        
        <div className="flex justify-end pt-4">
          <Button type="submit" disabled={!username.trim() || isLoading}>
            {isLoading ? (
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                Adding...
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Plus className="w-4 h-4" />
                Connect Account
              </div>
            )}
          </Button>
        </div>
      </form>

      <Dialog
        open={assignClientOpen}
        onOpenChange={(open) => {
          if (!open && !assignClosedRef.current) {
            assignClosedRef.current = true;
            const u = pendingUsername;
            setAssignClientOpen(false);
            setPendingAccountId(null);
            setPendingUsername('');
            if (u) setTimeout(() => onSuccess(u), 0);
          }
        }}
      >
        <DialogContent className="border-2 border-foreground max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" />
              Assign to client?
            </DialogTitle>
            <DialogDescription>
              Map @{pendingUsername} to a client so it appears when that client is selected in the sidebar. You can change this later from the account card.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div>
              <Label htmlFor="assign-client">Client</Label>
              <Select value={selectedClientTagId} onValueChange={setSelectedClientTagId}>
                <SelectTrigger id="assign-client" className="mt-2">
                  <SelectValue placeholder="Select client" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">No client</SelectItem>
                  {clientTags.map((t) => (
                    <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  assignClosedRef.current = true;
                  const u = pendingUsername;
                  setAssignClientOpen(false);
                  setPendingAccountId(null);
                  setPendingUsername('');
                  setTimeout(() => { if (u) onSuccess(u); }, 0);
                }}
              >
                Skip
              </Button>
              <Button
                type="button"
                disabled={assigningClient}
                onClick={async () => {
                  if (!pendingAccountId) return;
                  setAssigningClient(true);
                  try {
                    if (selectedClientTagId && selectedClientTagId !== '__none__') {
                      const { error } = await supabase.from('account_tags').insert({
                        account_id: pendingAccountId,
                        tag_id: selectedClientTagId,
                      });
                      if (error) throw error;
                      queryClient.invalidateQueries({ queryKey: ['account-tags'] });
                      queryClient.invalidateQueries({ queryKey: ['social-accounts-with-data'] });
                      queryClient.invalidateQueries({ queryKey: ['client-tags'] });
                      queryClient.invalidateQueries({ queryKey: ['client-filtered-account-ids'] });
                      toast({ title: 'Assigned to client', description: `@${pendingUsername} is now mapped to the selected client.` });
                    }
                    assignClosedRef.current = true;
                    const u = pendingUsername;
                    setAssignClientOpen(false);
                    setPendingAccountId(null);
                    setPendingUsername('');
                    setTimeout(() => { if (u) onSuccess(u); }, 0);
                  } catch (err: any) {
                    toast({ title: 'Failed to assign', description: err.message || 'Please try again.', variant: 'destructive' });
                  } finally {
                    setAssigningClient(false);
                  }
                }}
              >
                {assigningClient ? 'Assigning...' : 'Assign'}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
