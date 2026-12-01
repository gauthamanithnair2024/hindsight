import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertTriangle, Info, CheckCircle, XCircle, X, ChevronUp, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useState } from 'react';

interface BannerMessage {
  id: string;
  title: string;
  message: string;
  message_type: 'info' | 'warning' | 'error' | 'success';
  target_origin: string | null;
  is_active: boolean;
  expires_at: string | null;
}

const messageTypeIcons = {
  info: Info,
  warning: AlertTriangle,
  error: XCircle,
  success: CheckCircle,
};

const messageTypeStyles = {
  info: 'border-blue-500/30 bg-blue-500/10 text-blue-100',
  warning: 'border-yellow-500/30 bg-yellow-500/10 text-yellow-100',
  error: 'border-red-500/30 bg-red-500/10 text-red-100',
  success: 'border-green-500/30 bg-green-500/10 text-green-100',
} as const;

export const BannerDisplay = () => {
  const [dismissedMessages, setDismissedMessages] = useState<Set<string>>(new Set());
  const [collapsedMessages, setCollapsedMessages] = useState<Set<string>>(new Set());

  // Fetch active banner messages for current user
  const { data: bannerMessages = [] } = useQuery({
    queryKey: ['user-banner-messages'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('banner_messages')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Filter out expired messages
      const now = new Date();
      return (data as BannerMessage[]).filter(message => 
        !message.expires_at || new Date(message.expires_at) > now
      );
    },
    refetchInterval: 30000, // Refetch every 30 seconds to check for new messages
  });

  const visibleMessages = bannerMessages.filter(message => 
    !dismissedMessages.has(message.id)
  );

  const dismissMessage = (messageId: string) => {
    setDismissedMessages(prev => new Set([...prev, messageId]));
  };

  const toggleCollapse = (messageId: string) => {
    setCollapsedMessages(prev => {
      const newSet = new Set(prev);
      if (newSet.has(messageId)) {
        newSet.delete(messageId);
      } else {
        newSet.add(messageId);
      }
      return newSet;
    });
  };

  if (visibleMessages.length === 0) {
    return null;
  }

  return (
    <div className="w-full space-y-2">
      {visibleMessages.map((message) => {
        const Icon = messageTypeIcons[message.message_type];
        const isCollapsed = collapsedMessages.has(message.id);
        const styles = messageTypeStyles[message.message_type];

        return (
          <div key={message.id} className={`border rounded-lg ${styles} backdrop-blur-sm`}>
            <Collapsible open={!isCollapsed} onOpenChange={() => toggleCollapse(message.id)}>
              <div className="flex items-center justify-between p-3">
                <div className="flex items-center gap-3 flex-1">
                  <Icon className="h-5 w-5 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <h4 className="font-semibold text-sm">{message.title}</h4>
                    {isCollapsed && (
                      <p className="text-xs opacity-80 truncate">{message.message}</p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <CollapsibleTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 w-8 p-0 hover:bg-white/10"
                    >
                      {isCollapsed ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronUp className="h-4 w-4" />
                      )}
                    </Button>
                  </CollapsibleTrigger>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 hover:bg-white/10"
                    onClick={() => dismissMessage(message.id)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <CollapsibleContent>
                <div className="px-3 pb-3">
                  <p className="text-sm whitespace-pre-wrap leading-relaxed">
                    {message.message}
                  </p>
                </div>
              </CollapsibleContent>
            </Collapsible>
          </div>
        );
      })}
    </div>
  );
};