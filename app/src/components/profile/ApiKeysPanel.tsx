import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase, SUPABASE_URL } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { BookOpen, Copy, KeyRound, Plus, Trash2 } from "lucide-react";

const API_V1_BASE = `${SUPABASE_URL.replace(/\/$/, "")}/functions/v1/api-v1`;

const LIST_ACCOUNTS_CURL = `curl -sS "${API_V1_BASE}/accounts" \\
  -H "Authorization: Bearer $HS_API_KEY"`;

type ApiKeyRow = {
  id: string;
  name: string | null;
  key_prefix: string;
  created_at: string;
  revoked_at: string | null;
  last_used_at: string | null;
};

async function getAccessToken(): Promise<string> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  const token = data.session?.access_token;
  if (!token) throw new Error("Not authenticated");
  return token;
}

async function invokeApi<T>(
  path: string,
  method: "GET" | "POST",
  payload?: Record<string, unknown> | null,
): Promise<T> {
  const accessToken = await getAccessToken();
  const { data, error } = await supabase.functions.invoke("api-v1", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: {
      path,
      method,
      ...(payload ? { payload } : {}),
    },
  });
  if (error) {
    const msg =
      [error.message, (error as any).details].filter(Boolean).join(": ") ||
      "Request failed";
    throw new Error(msg);
  }
  return data as T;
}

export function ApiKeysPanel() {
  const queryClient = useQueryClient();
  const [newKeyName, setNewKeyName] = useState("");
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [createdMeta, setCreatedMeta] = useState<ApiKeyRow | null>(null);
  const [revokeId, setRevokeId] = useState<string | null>(null);
  const [apiHelpOpen, setApiHelpOpen] = useState(false);

  const copyText = async (text: string, title: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title, description: "Copied to clipboard." });
    } catch {
      toast({ title: "Copy failed", variant: "destructive" });
    }
  };

  const keysQuery = useQuery({
    queryKey: ["api-keys"],
    queryFn: async () => {
      const data = await invokeApi<{ keys: ApiKeyRow[] }>("/keys", "GET");
      return data.keys ?? [];
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const payload = { name: newKeyName.trim() || null } as unknown as Record<string, unknown>;
      const data = await invokeApi<{ key: string; meta: ApiKeyRow }>("/keys", "POST", payload);
      return data;
    },
    onSuccess: (data) => {
      setCreatedKey(data.key);
      setCreatedMeta(data.meta);
      setNewKeyName("");
      queryClient.invalidateQueries({ queryKey: ["api-keys"] });
    },
    onError: (err: any) => {
      toast({
        title: "Could not create key",
        description: err.message || "Please try again.",
        variant: "destructive",
      });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: async (id: string) => {
      await invokeApi<{ ok: boolean }>(`/keys/${encodeURIComponent(id)}/revoke`, "POST");
      return id;
    },
    onSuccess: () => {
      setRevokeId(null);
      queryClient.invalidateQueries({ queryKey: ["api-keys"] });
      toast({ title: "API key revoked", description: "This key can no longer be used." });
    },
    onError: (err: any) => {
      toast({
        title: "Could not revoke key",
        description: err.message || "Please try again.",
        variant: "destructive",
      });
    },
  });

  const sortedKeys = useMemo(() => {
    const keys = keysQuery.data ?? [];
    return [...keys].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [keysQuery.data]);

  return (
    <>
      <Card className="border-2 border-foreground shadow-brutal-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-primary" />
            API Keys
          </CardTitle>
          <CardDescription className="space-y-1">
            <span>Create and revoke keys for external integrations.</span>{" "}
            <Link to="/api-docs" className="font-medium text-foreground underline inline">
              Full API reference
            </Link>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <Collapsible open={apiHelpOpen} onOpenChange={setApiHelpOpen}>
            <CollapsibleTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="border-2 border-foreground w-full sm:w-auto"
              >
                <BookOpen className="h-4 w-4 mr-2" />
                {apiHelpOpen ? "Hide" : "Show"} API usage (base URL and curl)
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-3 pt-3 rounded-md border-2 border-foreground bg-muted/40 p-3 text-sm">
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Base URL</Label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input readOnly value={API_V1_BASE} className="font-mono text-xs border-2 border-foreground" />
                  <Button
                    type="button"
                    variant="outline"
                    className="border-2 border-foreground shrink-0"
                    onClick={() => copyText(API_V1_BASE, "Base URL copied")}
                  >
                    <Copy className="h-4 w-4 mr-2" />
                    Copy
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Example — list accounts</Label>
                <pre className="text-xs font-mono whitespace-pre-wrap break-all border-2 border-foreground bg-background p-2 rounded-sm">
                  {LIST_ACCOUNTS_CURL}
                </pre>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="border-2 border-foreground"
                  onClick={() => copyText(LIST_ACCOUNTS_CURL, "Example curl copied")}
                >
                  <Copy className="h-4 w-4 mr-2" />
                  Copy curl
                </Button>
                <p className="text-xs text-muted-foreground">
                  Set <span className="font-mono">HS_API_KEY</span> to your key, or paste the key into the header. See the repo README for{" "}
                  <span className="font-mono">/top-posts</span> and <span className="font-mono">POST /accounts</span>.
                </p>
              </div>
            </CollapsibleContent>
          </Collapsible>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="sm:col-span-2 space-y-2">
              <Label htmlFor="apiKeyName">Name (optional)</Label>
              <Input
                id="apiKeyName"
                value={newKeyName}
                onChange={(e) => setNewKeyName(e.target.value)}
                placeholder="e.g. Zapier, Retool, My script"
                className="border-2 border-foreground"
              />
            </div>
            <Button
              onClick={() => createMutation.mutate()}
              disabled={createMutation.isPending}
              className="border-2 border-foreground shadow-brutal-sm hover:-translate-y-0.5 transition-all"
            >
              <Plus className="h-4 w-4 mr-2" />
              {createMutation.isPending ? "Creating..." : "Create key"}
            </Button>
          </div>

          {keysQuery.isLoading ? (
            <div className="text-sm text-muted-foreground">Loading keys…</div>
          ) : keysQuery.isError ? (
            <div className="text-sm text-destructive">Failed to load keys.</div>
          ) : sortedKeys.length === 0 ? (
            <div className="text-sm text-muted-foreground">No API keys yet.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Prefix</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Last used</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedKeys.map((k) => {
                  const status = k.revoked_at ? "Revoked" : "Active";
                  return (
                    <TableRow key={k.id}>
                      <TableCell className="font-medium">{k.name || "—"}</TableCell>
                      <TableCell className="font-mono text-xs">{k.key_prefix}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {new Date(k.created_at).toLocaleString()}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {k.last_used_at ? new Date(k.last_used_at).toLocaleString() : "—"}
                      </TableCell>
                      <TableCell className={k.revoked_at ? "text-muted-foreground" : "text-primary font-semibold"}>
                        {status}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="destructive"
                          size="sm"
                          className="border-2 border-foreground"
                          disabled={!!k.revoked_at}
                          onClick={() => setRevokeId(k.id)}
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Revoke
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!createdKey} onOpenChange={(open) => !open && setCreatedKey(null)}>
        <DialogContent className="border-2 border-foreground">
          <DialogHeader>
            <DialogTitle>API key created</DialogTitle>
            <DialogDescription>Copy this key now — you won’t be able to see it again.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>Key</Label>
            <div className="flex items-center gap-2">
              <Input readOnly value={createdKey ?? ""} className="border-2 border-foreground font-mono text-xs" />
              <Button
                type="button"
                variant="outline"
                className="border-2 border-foreground"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(createdKey ?? "");
                    toast({ title: "Copied", description: "API key copied to clipboard." });
                  } catch {
                    toast({ title: "Copy failed", description: "Could not copy to clipboard.", variant: "destructive" });
                  }
                }}
              >
                <Copy className="h-4 w-4 mr-2" />
                Copy
              </Button>
            </div>
            {createdMeta?.key_prefix && (
              <p className="text-xs text-muted-foreground">
                Prefix: <span className="font-mono">{createdMeta.key_prefix}</span>
              </p>
            )}
          </div>
          <DialogFooter>
            <Button onClick={() => setCreatedKey(null)} className="border-2 border-foreground">
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!revokeId} onOpenChange={(open) => !open && setRevokeId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke API key?</AlertDialogTitle>
            <AlertDialogDescription>
              This key will immediately stop working for any integrations using it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => revokeId && revokeMutation.mutate(revokeId)}
            >
              {revokeMutation.isPending ? "Revoking..." : "Revoke"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

