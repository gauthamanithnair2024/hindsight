import { useMemo, useState, useCallback, useEffect } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { PageHeader } from "@/components/layout/PageHeader";
import { BannerDisplay } from "@/components/layout/BannerDisplay";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import {
  mapZernioAccountsForDashboard,
  parseZernioListAccountsPayload,
  type ZernioAccountApi,
} from "@/utils/mapZernioAccountsForDashboard";
import {
  aggregateZernioPeriodAnalytics,
  buildZernioPostTableRows,
  getZernioFollowersFromAnalytics,
  parseZernioAnalyticsOverview,
} from "@/utils/parseZernioAnalytics";
import { ZernioAccountInsightsTabs } from "@/components/zernio/ZernioAccountInsightsTabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  getZernioAnalyticsDateRange,
  type ZernioAnalyticsRangePreset,
  ZERNIO_RANGE_PRESET_OPTIONS,
} from "@/utils/zernioAnalyticsRange";
import {
  ArrowLeft,
  ExternalLink,
  Loader2,
  BarChart3,
  CalendarRange,
  ChevronDown,
} from "lucide-react";

export default function ConnectedAccountDetails() {
  const { accountId: accountIdParam } = useParams();
  const [searchParams] = useSearchParams();
  const workspaceId =
    searchParams.get("workspaceId") || searchParams.get("zernioProfileId") || "";
  const clientTagId = searchParams.get("clientTagId") || "";
  const accountId = accountIdParam ? decodeURIComponent(accountIdParam) : "";
  const { user } = useAuth();
  const { toast } = useToast();
  const [rangePreset, setRangePreset] = useState<ZernioAnalyticsRangePreset>("month");
  const { fromDate, toDate } = useMemo(
    () => getZernioAnalyticsDateRange(rangePreset),
    [rangePreset],
  );
  const [rawOpen, setRawOpen] = useState(false);

  const invokeConnection = useCallback(async (body: Record<string, unknown>) => {
    const { data, error } = await supabase.functions.invoke("zernio-proxy", { body });
    if (error) {
      let msg = error.message || "Connection request failed";
      if (data && typeof data === "object" && data !== null) {
        const d = data as Record<string, unknown>;
        if (typeof d.error === "string") msg = `${msg}: ${d.error}`;
        if (d.details !== undefined) {
          const slice = JSON.stringify(d.details).slice(0, 280);
          msg = `${msg} — ${slice}`;
        }
      }
      throw new Error(msg);
    }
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

  const { data, isLoading, error } = useQuery({
    queryKey: ["connected-account-detail", user?.id, workspaceId, clientTagId, accountId],
    queryFn: async () => {
      let ownedQuery = supabase
        .from("zernio_user_profiles")
        .select("id, display_name, client_tag_id")
        .eq("zernio_profile_id", workspaceId);
      if (clientTagId) {
        ownedQuery = ownedQuery.eq("client_tag_id", clientTagId);
      }
      const { data: owned, error: ownErr } = await ownedQuery.maybeSingle();
      if (ownErr) throw ownErr;
      if (!owned) throw new Error("Workspace not found or access denied");

      const res = await invokeConnection({
        action: "listAccounts",
        zernioProfileId: workspaceId,
      });
      const raw = parseZernioListAccountsPayload(res.data ?? res);
      const found = raw.find((a: ZernioAccountApi) => {
        const rid = typeof a._id === "string" ? a._id : typeof a.id === "string" ? a.id : "";
        return rid === accountId;
      });
      if (!found) return null;
      const mapped = mapZernioAccountsForDashboard([found], workspaceId)[0];
      return { raw: found, mapped, workspaceLabel: owned.display_name };
    },
    enabled: !!user?.id && !!workspaceId && !!accountId,
  });

  const platform = data?.mapped?.platform ?? "";

  const {
    data: analyticsPayload,
    isLoading: analyticsLoading,
    isError: analyticsIsError,
    error: analyticsError,
  } = useQuery({
    queryKey: [
      "connected-account-analytics",
      user?.id,
      workspaceId,
      accountId,
      platform,
      fromDate,
      toDate,
    ],
    queryFn: async () => {
      const res = await invokeConnection({
        action: "analytics",
        zernioProfileId: workspaceId,
        platform,
        fromDate,
        toDate,
        accountId,
      });
      return (res.data ?? res) as unknown;
    },
    enabled: !!user?.id && !!workspaceId && !!accountId && !!platform,
    retry: 1,
  });

  const period = useMemo(() => {
    if (analyticsPayload == null || analyticsIsError) return null;
    return aggregateZernioPeriodAnalytics(analyticsPayload, accountId, {
      fromDate,
      toDate,
    });
  }, [analyticsPayload, analyticsIsError, accountId, fromDate, toDate]);

  const overviewMeta = useMemo(() => {
    if (analyticsPayload == null || analyticsIsError) return null;
    return parseZernioAnalyticsOverview(analyticsPayload);
  }, [analyticsPayload, analyticsIsError]);

  const postRows = useMemo(() => {
    if (analyticsPayload == null || analyticsIsError) return [];
    return buildZernioPostTableRows(analyticsPayload, accountId, {
      fromDate,
      toDate,
    });
  }, [analyticsPayload, analyticsIsError, accountId, fromDate, toDate]);

  const apiFollowers = useMemo(() => {
    if (analyticsPayload == null || analyticsIsError) return null;
    return getZernioFollowersFromAnalytics(analyticsPayload, accountId);
  }, [analyticsPayload, analyticsIsError, accountId]);

  const snapshotStats = useMemo(() => {
    const ig = data?.mapped?.instagramData;
    return {
      totalFollowers: apiFollowers ?? ig?.followers_count ?? 0,
      totalViews: ig?.total_views ?? 0,
      totalPosts: ig?.total_posts ?? 0,
    };
  }, [data, apiFollowers]);

  const isYouTube = platform === "youtube";

  useEffect(() => {
    if (analyticsIsError && analyticsError) {
      toast({
        title: "Analytics unavailable",
        description:
          analyticsError instanceof Error
            ? analyticsError.message
            : "Check your analytics subscription and account permissions, then try another date range.",
        variant: "destructive",
      });
    }
  }, [analyticsIsError, analyticsError, toast]);

  if (!workspaceId || !accountId) {
    return (
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar />
        <SidebarInset className="p-6">
          <p className="text-muted-foreground">Missing workspace or account. Open from Your accounts.</p>
          <Button asChild variant="outline" className="mt-4 border-2 border-foreground">
            <Link to="/dashboard">Back</Link>
          </Button>
        </SidebarInset>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex w-full bg-background">
      <AppSidebar />
      <SidebarInset className="flex flex-col min-h-0 flex-1">
        <PageHeader
          title="Connected account"
          description={
            data?.workspaceLabel
              ? `Workspace: ${data.workspaceLabel} · Live connected data`
              : "Connected social profile"
          }
          shortcuts={`Analytics range · ${fromDate} → ${toDate}`}
          icon={BarChart3}
          actions={
            <>
              <div className="flex items-center gap-2">
                <span className="hidden md:inline text-xs font-bold text-muted-foreground uppercase tracking-wide whitespace-nowrap">
                  Range
                </span>
                <CalendarRange className="h-4 w-4 text-muted-foreground shrink-0 hidden sm:block" aria-hidden />
                <Select
                  value={rangePreset}
                  onValueChange={(v) => setRangePreset(v as ZernioAnalyticsRangePreset)}
                >
                  <SelectTrigger
                    aria-label="Analytics date range"
                    className="h-9 w-[min(42vw,11rem)] sm:w-[11rem] border-2 border-foreground rounded-none text-xs font-bold bg-background shadow-none"
                  >
                    <SelectValue placeholder="Range" />
                  </SelectTrigger>
                  <SelectContent className="border-2 border-foreground rounded-none">
                    {ZERNIO_RANGE_PRESET_OPTIONS.map((o) => (
                      <SelectItem
                        key={o.value}
                        value={o.value}
                        className="text-xs font-semibold rounded-none focus:bg-muted"
                      >
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button variant="outline" size="sm" className="border-2 border-foreground" asChild>
                <Link to="/dashboard">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Dashboard
                </Link>
              </Button>
            </>
          }
        />
        <div className="px-4 pb-4 shrink-0">
          <BannerDisplay />
        </div>

        <div className="flex-1 overflow-auto p-4 sm:p-6 space-y-6 max-w-7xl mx-auto w-full">
          {isLoading && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" /> Loading account…
            </div>
          )}
          {error && (
            <Card className="border-2 border-destructive">
              <CardContent className="p-4 text-destructive text-sm">
                {(error as Error).message}
              </CardContent>
            </Card>
          )}
          {!isLoading && !error && data === null && (
            <Card className="border-2 border-foreground">
              <CardContent className="p-6 text-center text-muted-foreground">
                Account not found in this workspace. It may have been disconnected.
                <Button asChild variant="outline" className="mt-4 border-2 border-foreground">
                  <Link to="/dashboard">Back to Dashboard</Link>
                </Button>
              </CardContent>
            </Card>
          )}
          {data?.mapped && (
            <>
              <Card className="border-2 border-foreground shadow-brutal-sm overflow-hidden">
                <CardContent className="p-4 sm:p-6">
                  <div className="flex flex-col sm:flex-row gap-4 sm:items-center">
                    {data.mapped.instagramData?.profile_picture_url ? (
                      <img
                        src={data.mapped.instagramData.profile_picture_url}
                        alt=""
                        className="w-20 h-20 rounded-full border-2 border-foreground object-cover shrink-0"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-full border-2 border-foreground bg-muted shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-black truncate">@{data.mapped.username}</h2>
                        <Badge variant="outline" className="border-foreground capitalize">
                          {data.mapped.platform}
                        </Badge>
                      </div>
                      {data.mapped.instagramData?.full_name && (
                        <p className="text-sm font-semibold text-muted-foreground mt-1">
                          {data.mapped.instagramData.full_name}
                        </p>
                      )}
                      {data.mapped.externalProfileUrl && (
                        <Button variant="link" className="h-auto p-0 mt-2" asChild>
                          <a
                            href={data.mapped.externalProfileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary font-bold inline-flex items-center gap-1"
                          >
                            <ExternalLink className="h-4 w-4" />
                            Open on {data.mapped.platform}
                          </a>
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>

              <ZernioAccountInsightsTabs
                platform={platform}
                username={data.mapped.username}
                externalProfileUrl={data.mapped.externalProfileUrl}
                isYouTube={isYouTube}
                fromDate={fromDate}
                toDate={toDate}
                rangePresetLabel={
                  ZERNIO_RANGE_PRESET_OPTIONS.find((o) => o.value === rangePreset)?.label ?? rangePreset
                }
                analyticsLoading={analyticsLoading}
                analyticsIsError={analyticsIsError}
                period={period}
                overviewMeta={overviewMeta}
                postRows={postRows}
                totalFollowers={snapshotStats.totalFollowers}
                workspaceId={workspaceId}
                accountId={accountId}
                clientTagId={clientTagId}
                invokeConnection={invokeConnection}
              />

              <Collapsible open={rawOpen} onOpenChange={setRawOpen}>
                <Card className="border-2 border-foreground shadow-brutal-sm">
                  <CollapsibleTrigger asChild>
                    <CardHeader className="cursor-pointer hover:bg-muted/40 transition-colors">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <CardTitle className="text-base">Raw analytics &amp; account</CardTitle>
                          <CardDescription>JSON for debugging / support</CardDescription>
                        </div>
                        <ChevronDown
                          className={`h-5 w-5 shrink-0 transition-transform ${rawOpen ? "rotate-180" : ""}`}
                        />
                      </div>
                    </CardHeader>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <CardContent className="space-y-4 pt-0">
                      {analyticsPayload != null && (
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-2">
                            Analytics response
                          </p>
                          <ScrollArea className="h-56 rounded-md border-2 border-foreground bg-muted/30 p-3">
                            <pre className="text-xs whitespace-pre-wrap break-all">
                              {JSON.stringify(analyticsPayload, null, 2)}
                            </pre>
                          </ScrollArea>
                        </div>
                      )}
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-2">
                          Account object
                        </p>
                        <ScrollArea className="h-40 rounded-md border border-foreground bg-muted/20 p-3">
                          <pre className="text-[10px] whitespace-pre-wrap break-all">
                            {JSON.stringify(data.raw, null, 2)}
                          </pre>
                        </ScrollArea>
                      </div>
                    </CardContent>
                  </CollapsibleContent>
                </Card>
              </Collapsible>
            </>
          )}
        </div>
      </SidebarInset>
    </div>
  );
}
