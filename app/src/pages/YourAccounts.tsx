import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams, Navigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import FloatingDecorations from "@/components/ui/floating-decorations";
import { SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { PageHeader } from "@/components/layout/PageHeader";
import { BannerDisplay } from "@/components/layout/BannerDisplay";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/contexts/AuthContext";
import { useSelectedClientTag } from "@/contexts/SelectedClientTagContext";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import {
  Link2,
  Loader2,
  RefreshCw,
  Plus,
  ExternalLink,
  BarChart3,
  LayoutGrid,
  List,
  Trash2,
} from "lucide-react";
import { AccountsList, type Account } from "@/components/dashboard/AccountsList";
import { StatsCards } from "@/components/dashboard/StatsCards";
import {
  mapZernioAccountsForDashboard,
  parseZernioListAccountsPayload,
} from "@/utils/mapZernioAccountsForDashboard";

type ZernioProfileRow = {
  id: string;
  client_tag_id: string;
  zernio_profile_id: string;
  display_name: string | null;
  created_at: string;
};

const CONNECT_PLATFORMS = [
  { id: "instagram", label: "Instagram" },
  { id: "facebook", label: "Facebook" },
  { id: "tiktok", label: "TikTok" },
  { id: "twitter", label: "X (Twitter)" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "youtube", label: "YouTube" },
  { id: "threads", label: "Threads" },
  { id: "pinterest", label: "Pinterest" },
] as const;

export default function YourAccounts() {
  const { user } = useAuth();
  const { selectedClientTagId } = useSelectedClientTag();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [selectedDateRange, setSelectedDateRange] = useState("Last Week");
  const [connectOpen, setConnectOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const { data: workspace, isLoading: profilesLoading } = useQuery({
    queryKey: ["zernio-workspace", selectedClientTagId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("zernio_user_profiles")
        .select("id, client_tag_id, zernio_profile_id, display_name, created_at")
        .eq("client_tag_id", selectedClientTagId!)
        .maybeSingle();
      if (error) throw error;
      return data as ZernioProfileRow | null;
    },
    enabled: !!user?.id && !!selectedClientTagId,
  });

  const selectedProfileId = workspace?.zernio_profile_id ?? null;

  useEffect(() => {
    if (searchParams.get("connected") === "1") {
      toast({
        title: "Returned from social login",
        description: "Loading latest connected accounts…",
      });
      void queryClient.invalidateQueries({ queryKey: ["zernio-live-accounts"] });
      void queryClient.invalidateQueries({ queryKey: ["zernio-workspace", selectedClientTagId] });
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, toast, queryClient, selectedClientTagId]);

  const activeProfile = workspace;

  const invokeConnection = useCallback(async (body: Record<string, unknown>) => {
    const { data, error } = await supabase.functions.invoke("zernio-proxy", { body });
    if (error) throw new Error(error.message || "Connection request failed");
    if (data && typeof data === "object" && "error" in data) {
      const msg =
        typeof (data as { error?: string }).error === "string"
          ? (data as { error: string }).error
          : "Connection error";
      const details = (data as { details?: unknown }).details;
      throw new Error(details ? `${msg}: ${JSON.stringify(details).slice(0, 200)}` : msg);
    }
    return data as Record<string, unknown>;
  }, []);

  const {
    data: zernioAccountsRaw = [],
    isLoading: accountsLoading,
    refetch: refetchZernioAccounts,
  } = useQuery({
    queryKey: ["zernio-live-accounts", selectedProfileId],
    queryFn: async () => {
      const res = await invokeConnection({
        action: "listAccounts",
        zernioProfileId: selectedProfileId!,
      });
      const raw = parseZernioListAccountsPayload(res.data ?? res);
      return mapZernioAccountsForDashboard(raw, selectedProfileId!) as Account[];
    },
    enabled: !!selectedProfileId,
    staleTime: 0,
  });

  const createWorkspaceMutation = useMutation({
    mutationFn: async (name: string) => {
      if (!selectedClientTagId) throw new Error("Select a client first.");
      const res = await invokeConnection({
        action: "createProfile",
        name: name.trim() || "My workspace",
      });
      const zernioProfileId = res.zernioProfileId as string;
      const displayName = (res.displayName as string) || name.trim() || "My workspace";
      const { error } = await supabase.from("zernio_user_profiles").insert({
        client_tag_id: selectedClientTagId,
        zernio_profile_id: zernioProfileId,
        display_name: displayName,
      });
      if (error) throw error;
      return zernioProfileId;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["zernio-workspace", selectedClientTagId] });
      setNewWorkspaceName("");
      toast({ title: "Workspace created", description: "Connect a social account from Connect account." });
    },
    onError: (e: Error) => {
      toast({ title: "Could not create workspace", description: e.message, variant: "destructive" });
    },
  });

  const connectMutation = useMutation({
    mutationFn: async ({ platform, zernioProfileId }: { platform: string; zernioProfileId: string }) => {
      const redirectUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}/your-accounts?connected=1`
          : undefined;
      const res = await invokeConnection({
        action: "connectUrl",
        platform,
        zernioProfileId,
        ...(redirectUrl ? { redirectUrl } : {}),
      });
      const authUrl = res.authUrl as string | null | undefined;
      if (!authUrl) {
        throw new Error("Connection service did not return a sign-in URL.");
      }
      return authUrl;
    },
    onSuccess: (authUrl) => {
      setConnectOpen(false);
      window.location.href = authUrl;
    },
    onError: (e: Error) => {
      toast({ title: "Connect failed", description: e.message, variant: "destructive" });
    },
  });

  const deleteWorkspaceMutation = useMutation({
    mutationFn: async (row: ZernioProfileRow) => {
      if (!selectedClientTagId) throw new Error("Select a client first.");
      const { error } = await supabase
        .from("zernio_user_profiles")
        .delete()
        .eq("id", row.id)
        .eq("client_tag_id", selectedClientTagId);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["zernio-workspace", selectedClientTagId] });
      void queryClient.invalidateQueries({ queryKey: ["zernio-live-accounts"] });
      toast({
        title: "Workspace deleted",
        description: "The social workspace was removed for this client.",
      });
    },
    onError: (e: Error) => {
      toast({ title: "Could not delete workspace", description: e.message, variant: "destructive" });
    },
  });

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refetchZernioAccounts();
      toast({ title: "Refreshed", description: "Loaded the latest connected accounts." });
    } catch (e) {
      toast({
        title: "Refresh failed",
        description: e instanceof Error ? e.message : "Error",
        variant: "destructive",
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return zernioAccountsRaw;
    return zernioAccountsRaw.filter((a) => {
      const name = a.instagramData?.full_name?.toLowerCase() || "";
      return a.username.toLowerCase().includes(q) || name.includes(q);
    });
  }, [zernioAccountsRaw, searchQuery]);

  const currentStats = useMemo(
    () => ({
      totalFollowers: filteredAccounts.reduce(
        (s, a) => s + (a.instagramData?.followers_count || 0),
        0,
      ),
      totalViews: 0,
      totalPosts: filteredAccounts.reduce(
        (s, a) => s + (a.instagramData?.total_posts || 0),
        0,
      ),
    }),
    [filteredAccounts],
  );

  const zeroStats = { totalFollowers: 0, totalViews: 0, totalPosts: 0 };

  if (!selectedClientTagId) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <TooltipProvider>
      <div className="min-h-screen flex w-full bg-background relative">
        <FloatingDecorations />
        <AppSidebar />
        <SidebarInset>
          <PageHeader
            title="Influencer Hub"
            description="Per client: connect social accounts with OAuth for live data (separate from Influencer Hub tracked accounts)."
            icon={BarChart3}
            actions={
              <>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="border-2 border-foreground w-8 h-8 shadow-brutal-sm"
                      disabled={!selectedProfileId || isRefreshing || accountsLoading}
                      onClick={() => void handleRefresh()}
                    >
                      <RefreshCw
                        className={`h-4 w-4 ${isRefreshing || accountsLoading ? "animate-spin" : ""}`}
                      />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Refresh connected accounts</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="border-2 border-foreground px-3 py-2 cursor-help bg-card shadow-brutal-sm">
                      <div className="text-sm font-bold">
                        <span className="text-primary">{filteredAccounts.length}</span>
                        <span className="mx-1">connected</span>
                      </div>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="font-medium">OAuth connections</p>
                    <p className="text-xs text-muted-foreground">Profiles linked via OAuth</p>
                  </TooltipContent>
                </Tooltip>
              </>
            }
          />

          <div className="px-4 pb-4">
            <BannerDisplay />
          </div>

          {/* Workspace + connected accounts load for the client selected in the sidebar */}
          <div className="px-4 sm:px-6 pb-4">
            <div className="flex flex-col sm:flex-row gap-3 sm:items-end sm:justify-between border-2 border-foreground bg-card p-4 shadow-brutal-sm">
              <div className="flex-1 space-y-2 min-w-0">
                <Label>Social workspace</Label>
                {profilesLoading ? (
                  <div className="flex items-center gap-2 text-muted-foreground text-sm">
                    <Loader2 className="h-4 w-4 animate-spin" /> Loading…
                  </div>
                ) : !workspace ? (
                  <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-end">
                    <Input
                      placeholder="Workspace name"
                      value={newWorkspaceName}
                      onChange={(e) => setNewWorkspaceName(e.target.value)}
                      className="max-w-md border-2 border-foreground"
                    />
                    <Button
                      className="border-2 border-foreground font-bold shrink-0"
                      disabled={createWorkspaceMutation.isPending}
                      onClick={() => createWorkspaceMutation.mutate(newWorkspaceName)}
                    >
                      {createWorkspaceMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      ) : (
                        <Plus className="h-4 w-4 mr-2" />
                      )}
                      Create workspace
                    </Button>
                  </div>
                ) : (
                  <div className="text-sm space-y-1">
                    <p className="font-bold">{workspace.display_name || "Workspace"}</p>
                    <p className="text-muted-foreground font-mono text-xs">
                      Workspace ID · {workspace.zernio_profile_id.slice(0, 14)}…
                    </p>
                    <div className="pt-1">
                      <Button
                        variant="outline"
                        size="sm"
                        className="border-2 border-destructive text-destructive font-bold rounded-none"
                        disabled={deleteWorkspaceMutation.isPending}
                        onClick={() => {
                          const ok = window.confirm(
                            "Delete this workspace for this client? This removes workspace mapping and related starred-post records.",
                          );
                          if (!ok) return;
                          deleteWorkspaceMutation.mutate(workspace);
                        }}
                      >
                        {deleteWorkspaceMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        ) : (
                          <Trash2 className="h-4 w-4 mr-2" />
                        )}
                        Delete workspace
                      </Button>
                    </div>
                  </div>
                )}
              </div>
              <Dialog open={connectOpen} onOpenChange={setConnectOpen}>
                <DialogTrigger asChild>
                  <Button
                    className="border-2 border-foreground font-bold shrink-0 w-full sm:w-auto"
                    disabled={!activeProfile}
                  >
                    <Link2 className="h-4 w-4 mr-2" />
                    Connect account
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-lg border-2 border-foreground max-h-[85vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Connect a network</DialogTitle>
                  </DialogHeader>
                  <p className="text-sm text-muted-foreground mb-3">
                    OAuth opens in this window. After authorizing, return here and refresh.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {CONNECT_PLATFORMS.map((p) => (
                      <Button
                        key={p.id}
                        variant="secondary"
                        className="border border-foreground justify-between"
                        disabled={connectMutation.isPending || !activeProfile}
                        onClick={() =>
                          connectMutation.mutate({
                            platform: p.id,
                            zernioProfileId: activeProfile!.zernio_profile_id,
                          })
                        }
                      >
                        {p.label}
                        <ExternalLink className="h-3.5 w-3.5 opacity-60" />
                      </Button>
                    ))}
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>

          <div className="flex-1 p-4 sm:p-6 overflow-hidden relative z-10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6">
              <div>
                <h2 className="text-xl font-bold mb-1">Performance Overview</h2>
                <p className="text-muted-foreground text-sm">
                  Live follower & post counts from the network (views may not appear in this list).
                </p>
              </div>
              <div className="mt-4 sm:mt-0">
                <Select value={selectedDateRange} onValueChange={setSelectedDateRange}>
                  <SelectTrigger className="border-2 border-foreground px-3 py-2 text-sm w-[140px] shadow-brutal-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Last Day">Last Day</SelectItem>
                    <SelectItem value="Last Week">Last Week</SelectItem>
                    <SelectItem value="Last Month">Last Month</SelectItem>
                    <SelectItem value="Last 3 Months">Last 3 Months</SelectItem>
                    <SelectItem value="All Time">All Time</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <StatsCards
              stats={selectedProfileId ? currentStats : zeroStats}
              previousStats={zeroStats}
              isLoading={!!selectedProfileId && accountsLoading}
              hideChanges
              hideViewsCard
              accountsWithData={filteredAccounts}
            />

            <div className="mt-8 flex flex-col h-[calc(100vh-380px)] sm:h-[calc(100vh-320px)]">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-4 gap-4">
                <div className="flex items-center gap-3">
                  <h2 className="text-xl font-bold">
                    🎯 Your Accounts ({filteredAccounts.length})
                  </h2>
                  <div className="flex border-2 border-foreground">
                    <button
                      type="button"
                      onClick={() => setViewMode("grid")}
                      className={`p-1.5 transition-colors ${
                        viewMode === "grid"
                          ? "bg-foreground text-background"
                          : "bg-card text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <LayoutGrid className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode("list")}
                      className={`p-1.5 border-l-2 border-foreground transition-colors ${
                        viewMode === "list"
                          ? "bg-foreground text-background"
                          : "bg-card text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <List className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="mb-4">
                <Input
                  placeholder="Search accounts..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="max-w-full sm:max-w-md border-2 border-foreground"
                />
              </div>

              <div className="flex-1 min-h-0 border-2 border-foreground p-2 sm:p-4 overflow-visible shadow-brutal">
                <ScrollArea className="h-full w-full">
                  <div className="pr-2 sm:pr-4 overflow-visible">
                    {!selectedProfileId ? (
                      <div className="p-8 text-center text-muted-foreground text-sm">
                        Create a workspace above to load connected accounts for this client.
                      </div>
                    ) : (
                      <AccountsList
                        accounts={filteredAccounts}
                        isLoading={accountsLoading}
                        onRefetch={() => void refetchZernioAccounts()}
                        selectedDateRange={selectedDateRange}
                        selectedTagIds={[]}
                        viewMode={viewMode}
                        connectionMode="zernio"
                        zernioClientTagId={selectedClientTagId}
                      />
                    )}
                  </div>
                </ScrollArea>
              </div>
            </div>
          </div>
        </SidebarInset>
      </div>
    </TooltipProvider>
  );
}
