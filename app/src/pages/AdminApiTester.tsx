import React, { useState } from 'react';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { Activity, Clock, Loader2, Play, Server, RefreshCw, Users, Zap } from 'lucide-react';

interface ApiResult {
  endpoint: string;
  url?: string;
  method?: string;
  http_status?: number;
  response_time_ms?: number;
  data?: any;
  error?: string;
  status?: string;
}

const ENDPOINTS = [
  { id: 'health', label: 'Health Check', icon: Activity, description: 'GET /health — Check server is running', needsUsername: false },
  { id: 'health-full', label: 'Health (Full)', icon: Server, description: 'GET / — Health with service name', needsUsername: false },
  { id: 'queue', label: 'Ingest Queue', icon: Users, description: 'GET /ingest/queue — Current queue size', needsUsername: false },
  { id: 'summary', label: 'Account Summary', icon: Zap, description: 'GET /summary/{username} — Full account summary', needsUsername: true },
  { id: 'combined', label: 'Combined Posts', icon: RefreshCw, description: 'GET /combined/{username} — Raw posts + reels', needsUsername: true },
  { id: 'ingest', label: 'Trigger Ingest', icon: Play, description: 'POST /ingest/{username} — Queue full ingest', needsUsername: true },
  { id: 'daily-update-api', label: 'Daily Update (API)', icon: Clock, description: 'POST /daily-update — Fetch latest posts for all accounts', needsUsername: false },
  { id: 'update-inactive', label: 'Update Inactive Accounts', icon: Users, description: 'Edge function — Mark accounts inactive for expired subs', needsUsername: false },
  { id: 'process-queue', label: 'Process Account Queue', icon: RefreshCw, description: 'Process up to 10 pending queue items (run repeatedly until queue empty)', needsUsername: false },
];

const AdminApiTester = () => {
  const [username, setUsername] = useState('');
  const [results, setResults] = useState<Record<string, { loading: boolean; result?: ApiResult; error?: string }>>({});

  const callEndpoint = async (endpointId: string) => {
    const endpoint = ENDPOINTS.find(e => e.id === endpointId);
    if (!endpoint) return;

    if (endpoint.needsUsername && !username.trim()) {
      setResults(prev => ({
        ...prev,
        [endpointId]: { loading: false, error: 'Username is required for this endpoint' },
      }));
      return;
    }

    setResults(prev => ({ ...prev, [endpointId]: { loading: true } }));

    try {
      const { data, error } = await supabase.functions.invoke('admin-api-tester', {
        body: {
          endpoint: endpointId,
          username: username.trim() || undefined,
        },
      });

      if (error) throw error;

      setResults(prev => ({
        ...prev,
        [endpointId]: { loading: false, result: data },
      }));
    } catch (err: any) {
      setResults(prev => ({
        ...prev,
        [endpointId]: { loading: false, error: err.message || 'Request failed' },
      }));
    }
  };

  const getStatusColor = (status?: number) => {
    if (!status) return 'secondary';
    if (status >= 200 && status < 300) return 'default';
    if (status >= 400 && status < 500) return 'destructive';
    return 'destructive';
  };

  return (
    <div className="flex min-h-screen w-full bg-background">
      <AppSidebar />
      <main className="flex-1 p-4 md:p-6 overflow-auto">
        <div className="max-w-4xl mx-auto space-y-6">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Backend API Tester</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Admin tool to manually test Hindsight API endpoints and internal edge functions.
            </p>
          </div>

          {/* Username input */}
          <Card className="border-2 border-foreground">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-bold">Username (for account endpoints)</CardTitle>
            </CardHeader>
            <CardContent>
              <Input
                placeholder="e.g. jlo"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="max-w-sm border-2 border-foreground"
              />
            </CardContent>
          </Card>

          {/* Endpoint cards */}
          <div className="grid gap-4 md:grid-cols-2">
            {ENDPOINTS.map((ep) => {
              const state = results[ep.id];
              const Icon = ep.icon;

              return (
                <Card key={ep.id} className="border-2 border-foreground">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Icon className="h-4 w-4" />
                        <CardTitle className="text-sm font-bold">{ep.label}</CardTitle>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => callEndpoint(ep.id)}
                        disabled={state?.loading}
                        className="border-2 border-foreground shadow-brutal-sm"
                      >
                        {state?.loading ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Play className="h-3 w-3" />
                        )}
                        <span className="ml-1.5 text-xs">Run</span>
                      </Button>
                    </div>
                    <CardDescription className="text-xs">{ep.description}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {state?.error && (
                      <div className="text-xs text-destructive bg-destructive/10 p-2 rounded border border-destructive/20 break-all">
                        {state.error}
                      </div>
                    )}
                    {state?.result && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          {state.result.http_status && (
                            <Badge variant={getStatusColor(state.result.http_status)}>
                              {state.result.http_status}
                            </Badge>
                          )}
                          {state.result.status && (
                            <Badge variant={state.result.status === 'success' ? 'default' : 'destructive'}>
                              {state.result.status}
                            </Badge>
                          )}
                          {state.result.response_time_ms != null && (
                            <span className="text-[10px] text-muted-foreground">
                              {state.result.response_time_ms}ms
                            </span>
                          )}
                          {state.result.method && (
                            <span className="text-[10px] font-mono text-muted-foreground">
                              {state.result.method}
                            </span>
                          )}
                        </div>
                        <pre className="text-[11px] bg-muted p-2 rounded overflow-auto max-h-60 border border-foreground/10 whitespace-pre-wrap break-all">
                          {JSON.stringify(state.result.data, null, 2)}
                        </pre>
                      </div>
                    )}
                    {!state && (
                      <p className="text-xs text-muted-foreground italic">Click Run to test</p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
};

export default AdminApiTester;
