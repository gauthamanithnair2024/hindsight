import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useClientFilteredAccountIds } from '@/hooks/useClientFilteredAccountIds';
import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Bell, TrendingUp, TrendingDown, Activity, FileText } from 'lucide-react';
import { PageLoading } from '@/components/ui/loading';

export const AlertFeed = () => {
  const { user } = useAuth();
  const { filteredAccountIds: clientFilteredAccountIds } = useClientFilteredAccountIds();

  const { data: logs, isLoading } = useQuery({
    queryKey: ['watchlist-alert-logs', user?.id, clientFilteredAccountIds],
    queryFn: async () => {
      if (!user) return [];
      let query = supabase
        .from('watchlist_alert_logs')
        .select('*, social_accounts!inner(username, platform)')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);
      if (clientFilteredAccountIds !== null) {
        if (clientFilteredAccountIds.length === 0) return [];
        query = query.in('account_id', clientFilteredAccountIds);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  if (isLoading) return <PageLoading />;

  if (!logs || logs.length === 0) {
    return (
      <Card className="border-2 border-foreground shadow-brutal-sm">
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Bell className="h-12 w-12 text-muted-foreground mb-4" />
          <CardTitle className="text-xl mb-2">No Alerts Yet</CardTitle>
          <CardDescription className="text-center">
            Configure alert settings for your accounts to start receiving notifications.
          </CardDescription>
        </CardContent>
      </Card>
    );
  }

  const getAlertIcon = (type: string, data: any) => {
    if (type === 'follower_change') {
      return data?.delta_pct > 0 ? (
        <TrendingUp className="h-4 w-4 text-green-500" />
      ) : (
        <TrendingDown className="h-4 w-4 text-red-500" />
      );
    }
    if (type === 'engagement_spike') return <Activity className="h-4 w-4 text-orange-500" />;
    if (type === 'new_posts') return <FileText className="h-4 w-4 text-blue-500" />;
    return <Bell className="h-4 w-4" />;
  };

  const getAlertLabel = (type: string) => {
    switch (type) {
      case 'follower_change': return 'Followers';
      case 'engagement_spike': return 'Engagement';
      case 'new_posts': return 'New Posts';
      default: return type;
    }
  };

  const getAlertDescription = (type: string, data: any, username: string) => {
    if (type === 'follower_change') {
      const dir = data.delta_pct > 0 ? 'gained' : 'lost';
      return `@${username} ${dir} ${Math.abs(data.delta_pct)}% followers (${data.old_value?.toLocaleString()} → ${data.new_value?.toLocaleString()})`;
    }
    if (type === 'engagement_spike') {
      return `@${username} engagement changed by ${data.delta_pct > 0 ? '+' : ''}${data.delta_pct}%`;
    }
    if (type === 'new_posts') {
      return `@${username} published ${data.new_posts} new post(s)`;
    }
    return '';
  };

  return (
    <div className="space-y-3">
      {logs.map((log: any) => {
        const account = log.social_accounts;
        const alertData = log.alert_data || {};
        return (
          <Card key={log.id} className="border-2 border-foreground shadow-brutal-sm">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="mt-1">{getAlertIcon(log.alert_type, alertData)}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant="outline" className="text-xs">
                      {getAlertLabel(log.alert_type)}
                    </Badge>
                    {log.email_sent && (
                      <Badge variant="secondary" className="text-xs">
                        📧 Emailed
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-foreground">
                    {getAlertDescription(log.alert_type, alertData, account?.username || 'unknown')}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {new Date(log.created_at).toLocaleString()}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};
