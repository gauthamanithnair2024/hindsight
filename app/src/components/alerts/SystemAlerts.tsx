import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Bell } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { PageLoading } from '@/components/ui/loading';

interface BannerMessage {
  id: string;
  title: string;
  message: string;
  message_type: 'info' | 'warning' | 'error' | 'success';
  target_origin: string | null;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
}

export const SystemAlerts = () => {
  const [dismissedMessages, setDismissedMessages] = useState<string[]>([]);

  const { data: bannerMessages, isLoading } = useQuery({
    queryKey: ['banner-messages'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('banner_messages')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as BannerMessage[];
    },
  });

  const dismissMessage = (messageId: string) => {
    setDismissedMessages((prev) => [...prev, messageId]);
    toast.success('Alert dismissed');
  };

  const getVariantColor = (type: string) => {
    switch (type) {
      case 'error': return 'destructive' as const;
      case 'warning': return 'secondary' as const;
      case 'success': return 'default' as const;
      default: return 'outline' as const;
    }
  };

  const filteredMessages =
    bannerMessages?.filter((message) => {
      if (dismissedMessages.includes(message.id)) return false;
      if (message.expires_at && new Date(message.expires_at) < new Date()) return false;
      return true;
    }) || [];

  if (isLoading) return <PageLoading />;

  if (filteredMessages.length === 0) {
    return (
      <Card className="border-2 border-foreground shadow-brutal-sm">
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Bell className="h-12 w-12 text-muted-foreground mb-4" />
          <CardTitle className="text-xl mb-2">No System Alerts</CardTitle>
          <CardDescription className="text-center">
            No system notifications at the moment.
          </CardDescription>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {filteredMessages.map((message) => (
        <Card key={message.id} className="border-2 border-foreground shadow-brutal-sm">
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <Badge variant={getVariantColor(message.message_type)}>
                  {message.message_type}
                </Badge>
                <CardTitle className="text-lg">{message.title}</CardTitle>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => dismissMessage(message.id)}
                className="text-muted-foreground hover:text-foreground"
              >
                Dismiss
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <CardDescription className="mb-3">{message.message}</CardDescription>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Created: {new Date(message.created_at).toLocaleDateString()}</span>
              {message.expires_at && (
                <span>Expires: {new Date(message.expires_at).toLocaleDateString()}</span>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};
