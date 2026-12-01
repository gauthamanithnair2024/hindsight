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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar, Mail, Clock, BarChart3, TrendingUp, FileText, Timer } from 'lucide-react';
import { PageLoading } from '@/components/ui/loading';
import { toast } from 'sonner';
import { useState } from 'react';

export const ScheduledReports = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { filteredAccountIds: clientFilteredAccountIds } = useClientFilteredAccountIds();

  const { data: accountsRaw, isLoading: accountsLoading } = useQuery({
    queryKey: ['social-accounts-for-reports', user?.id, clientFilteredAccountIds],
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

  const { data: reportSettings, isLoading: settingsLoading } = useQuery({
    queryKey: ['scheduled-report-settings', user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from('scheduled_report_settings')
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
        .from('scheduled_report_settings')
        .upsert(payload, { onConflict: 'user_id,account_id' })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scheduled-report-settings'] });
      toast.success('Report schedule updated');
    },
    onError: (err: any) => {
      toast.error('Failed to update: ' + err.message);
    },
  });

  if (accountsLoading || settingsLoading) return <PageLoading />;

  if (!accounts || accounts.length === 0) {
    return (
      <Card className="border-2 border-foreground shadow-brutal-sm">
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Calendar className="h-12 w-12 text-muted-foreground mb-4" />
          <CardTitle className="text-xl mb-2">No Accounts</CardTitle>
          <CardDescription className="text-center">
            Add social accounts to set up periodic email reports.
          </CardDescription>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card className="border-2 border-foreground shadow-brutal-sm bg-muted/30">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <Mail className="h-5 w-5 text-primary mt-0.5" />
            <div>
              <p className="text-sm font-medium">Scheduled Email Reports</p>
              <p className="text-xs text-muted-foreground mt-1">
                Receive periodic performance reports for your tracked accounts. Choose daily, weekly, biweekly, or monthly frequency per account.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {accounts.map((account) => {
        const existing = reportSettings?.find((s: any) => s.account_id === account.id);
        return (
          <ReportSettingCard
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

function ReportSettingCard({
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
  const [frequency, setFrequency] = useState(setting?.frequency ?? 'weekly');
  const [notifyEmail, setNotifyEmail] = useState(setting?.notify_email ?? '');
  const [includeGrowth, setIncludeGrowth] = useState(setting?.include_growth ?? true);
  const [includeEngagement, setIncludeEngagement] = useState(setting?.include_engagement ?? true);
  const [includeTopPosts, setIncludeTopPosts] = useState(setting?.include_top_posts ?? true);
  const [includePostingTimes, setIncludePostingTimes] = useState(setting?.include_posting_times ?? true);

  const handleSave = () => {
    onSave({
      user_id: userId,
      account_id: account.id,
      is_active: isActive,
      frequency,
      notify_email: notifyEmail || null,
      include_growth: includeGrowth,
      include_engagement: includeEngagement,
      include_top_posts: includeTopPosts,
      include_posting_times: includePostingTimes,
    });
  };

  const getFrequencyLabel = (freq: string) => {
    switch (freq) {
      case 'daily': return 'Every day';
      case 'weekly': return 'Every week';
      case 'biweekly': return 'Every 2 weeks';
      case 'monthly': return 'Every month';
      default: return freq;
    }
  };

  return (
    <Card className="border-2 border-foreground shadow-brutal-sm">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CardTitle className="text-base">@{account.username}</CardTitle>
            <Badge variant="outline" className="text-xs">{account.platform}</Badge>
            {isActive && (
              <Badge className="text-xs bg-primary/10 text-primary border-primary/20">
                <Clock className="h-3 w-3 mr-1" />
                {getFrequencyLabel(frequency)}
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Label htmlFor={`report-active-${account.id}`} className="text-xs text-muted-foreground">
              Active
            </Label>
            <Switch
              id={`report-active-${account.id}`}
              checked={isActive}
              onCheckedChange={setIsActive}
            />
          </div>
        </div>
      </CardHeader>
      {isActive && (
        <CardContent className="space-y-4">
          {/* Frequency */}
          <div className="flex items-center gap-3">
            <Label className="text-sm text-muted-foreground whitespace-nowrap flex items-center gap-2">
              <Timer className="h-4 w-4" />
              Frequency:
            </Label>
            <Select value={frequency} onValueChange={setFrequency}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="daily">Daily</SelectItem>
                <SelectItem value="weekly">Weekly</SelectItem>
                <SelectItem value="biweekly">Biweekly</SelectItem>
                <SelectItem value="monthly">Monthly</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Report sections */}
          <div>
            <Label className="text-sm text-muted-foreground mb-2 block">Include in report:</Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/50">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-muted-foreground" />
                  <Label className="text-sm">Growth Analysis</Label>
                </div>
                <Switch checked={includeGrowth} onCheckedChange={setIncludeGrowth} />
              </div>
              <div className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/50">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-muted-foreground" />
                  <Label className="text-sm">Engagement Stats</Label>
                </div>
                <Switch checked={includeEngagement} onCheckedChange={setIncludeEngagement} />
              </div>
              <div className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/50">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <Label className="text-sm">Top Posts</Label>
                </div>
                <Switch checked={includeTopPosts} onCheckedChange={setIncludeTopPosts} />
              </div>
              <div className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/50">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <Label className="text-sm">Best Posting Times</Label>
                </div>
                <Switch checked={includePostingTimes} onCheckedChange={setIncludePostingTimes} />
              </div>
            </div>
          </div>

          {/* Email */}
          <div className="flex items-center gap-3">
            <Label className="text-sm text-muted-foreground whitespace-nowrap flex items-center gap-2">
              <Mail className="h-4 w-4" />
              Send to:
            </Label>
            <Input
              type="email"
              value={notifyEmail}
              onChange={(e) => setNotifyEmail(e.target.value)}
              placeholder="Leave empty to use account email"
              className="flex-1"
            />
          </div>

          {setting?.next_send_at && (
            <p className="text-xs text-muted-foreground">
              Next report: {new Date(setting.next_send_at).toLocaleDateString()} at {new Date(setting.next_send_at).toLocaleTimeString()}
            </p>
          )}

          <Button onClick={handleSave} disabled={isSaving} size="sm">
            {isSaving ? 'Saving...' : 'Save Schedule'}
          </Button>
        </CardContent>
      )}
    </Card>
  );
}
