import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useClientFilteredAccountIds } from '@/hooks/useClientFilteredAccountIds';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Settings, Bell, Users, Activity, FileText } from 'lucide-react';
import { PageLoading } from '@/components/ui/loading';
import { toast } from 'sonner';
import { useState } from 'react';

export const AlertSettings = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { filteredAccountIds: clientFilteredAccountIds } = useClientFilteredAccountIds();

  // Fetch user's social accounts
  const { data: accountsRaw, isLoading: accountsLoading } = useQuery({
    queryKey: ['social-accounts-for-alerts', user?.id, clientFilteredAccountIds],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from('social_accounts')
        .select('id, username, platform')
        .eq('client_id', user.id)
        .eq('status', 'active');
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const accounts = clientFilteredAccountIds === null
    ? accountsRaw ?? []
    : (accountsRaw ?? []).filter((a) => clientFilteredAccountIds?.includes(a.id));

  // Fetch existing alert settings
  const { data: settings, isLoading: settingsLoading } = useQuery({
    queryKey: ['watchlist-alert-settings', user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from('watchlist_alert_settings')
        .select('*')
        .eq('user_id', user.id);
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const upsertMutation = useMutation({
    mutationFn: async (payload: any) => {
      const { data, error } = await supabase
        .from('watchlist_alert_settings')
        .upsert(payload, { onConflict: 'user_id,account_id' })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['watchlist-alert-settings'] });
      toast.success('Alert settings updated');
    },
    onError: (err: any) => {
      toast.error('Failed to update settings: ' + err.message);
    },
  });

  if (accountsLoading || settingsLoading) return <PageLoading />;

  if (!accounts || accounts.length === 0) {
    return (
      <Card className="border-2 border-foreground shadow-brutal-sm">
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Settings className="h-12 w-12 text-muted-foreground mb-4" />
          <CardTitle className="text-xl mb-2">No Accounts</CardTitle>
          <CardDescription className="text-center">
            Add social accounts to configure watchlist alerts.
          </CardDescription>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {accounts.map((account) => {
        const existing = settings?.find((s) => s.account_id === account.id);
        return (
          <AlertSettingCard
            key={account.id}
            account={account}
            setting={existing}
            userId={user!.id}
            onSave={(payload: any) => upsertMutation.mutate(payload)}
            isSaving={upsertMutation.isPending}
          />
        );
      })}
    </div>
  );
};

function AlertSettingCard({
  account,
  setting,
  userId,
  onSave,
  isSaving,
}: {
  account: any;
  setting: any;
  userId: string;
  onSave: (payload: any) => void;
  isSaving: boolean;
}) {
  const [isActive, setIsActive] = useState(setting?.is_active ?? false);
  const [followerChange, setFollowerChange] = useState(setting?.alert_on_follower_change ?? true);
  const [followerThreshold, setFollowerThreshold] = useState(setting?.follower_change_threshold ?? 5);
  const [engagementSpike, setEngagementSpike] = useState(setting?.alert_on_engagement_spike ?? true);
  const [newPosts, setNewPosts] = useState(setting?.alert_on_new_posts ?? true);
  const [emailEnabled, setEmailEnabled] = useState(setting?.email_enabled ?? true);
  const [notifyEmail, setNotifyEmail] = useState(setting?.notify_email ?? '');

  const handleSave = () => {
    onSave({
      user_id: userId,
      account_id: account.id,
      is_active: isActive,
      alert_on_follower_change: followerChange,
      follower_change_threshold: followerThreshold,
      alert_on_engagement_spike: engagementSpike,
      alert_on_new_posts: newPosts,
      email_enabled: emailEnabled,
      notify_email: notifyEmail || null,
    });
  };

  return (
    <Card className="border-2 border-foreground shadow-brutal-sm">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CardTitle className="text-base">@{account.username}</CardTitle>
            <Badge variant="outline" className="text-xs">{account.platform}</Badge>
          </div>
          <div className="flex items-center gap-2">
            <Label htmlFor={`active-${account.id}`} className="text-xs text-muted-foreground">
              Active
            </Label>
            <Switch
              id={`active-${account.id}`}
              checked={isActive}
              onCheckedChange={setIsActive}
            />
          </div>
        </div>
      </CardHeader>
      {isActive && (
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/50">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-muted-foreground" />
                <Label className="text-sm">Follower Change</Label>
              </div>
              <Switch checked={followerChange} onCheckedChange={setFollowerChange} />
            </div>
            <div className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/50">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-muted-foreground" />
                <Label className="text-sm">Engagement Spike</Label>
              </div>
              <Switch checked={engagementSpike} onCheckedChange={setEngagementSpike} />
            </div>
            <div className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/50">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-muted-foreground" />
                <Label className="text-sm">New Posts</Label>
              </div>
              <Switch checked={newPosts} onCheckedChange={setNewPosts} />
            </div>
          </div>

          {followerChange && (
            <div className="flex items-center gap-3">
              <Label className="text-sm text-muted-foreground whitespace-nowrap">
                Follower threshold:
              </Label>
              <Input
                type="number"
                value={followerThreshold}
                onChange={(e) => setFollowerThreshold(parseInt(e.target.value) || 5)}
                className="w-20"
                min={1}
                max={100}
              />
              <span className="text-sm text-muted-foreground">%</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/50">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-muted-foreground" />
              <Label className="text-sm">Email Notifications</Label>
            </div>
            <Switch checked={emailEnabled} onCheckedChange={setEmailEnabled} />
          </div>

          {emailEnabled && (
            <div className="flex items-center gap-3">
              <Label className="text-sm text-muted-foreground whitespace-nowrap">
                Notify email:
              </Label>
              <Input
                type="email"
                value={notifyEmail}
                onChange={(e) => setNotifyEmail(e.target.value)}
                placeholder="Leave empty to use account email"
                className="flex-1"
              />
            </div>
          )}

          <Button onClick={handleSave} disabled={isSaving} size="sm">
            {isSaving ? 'Saving...' : 'Save Settings'}
          </Button>
        </CardContent>
      )}
    </Card>
  );
}
